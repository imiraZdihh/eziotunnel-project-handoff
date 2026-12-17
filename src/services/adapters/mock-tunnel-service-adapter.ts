import { DEFAULT_SETTINGS, IDLE_CONNECTION, seedLogs, seedProfiles } from "../mock-data";
import { tunnelError, TUNNEL_ERRORS, type ConnectStep } from "../tunnel-state";
import type {
  ConnectionSnapshot,
  LogEntry,
  LogLevel,
  Profile,
  ServiceEvent,
  Settings,
  TestReport,
  TestStage,
  TunnelErrorCode,
  TunnelServiceAdapter,
} from "../types";
import { parseVlessUrl, redactSensitive } from "../vless";

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const between = (min: number, max: number) => Math.round(min + Math.random() * (max - min));

/** Hosts under .invalid fail their TLS stage so error states can be demonstrated. */
const isBrokenHost = (profile: Profile) => profile.address.endsWith(".invalid");

const STAGES: Array<Pick<TestStage, "id" | "label">> = [
  { id: "dns", label: "DNS lookup" },
  { id: "tcp", label: "TCP connection" },
  { id: "tls", label: "TLS handshake" },
  { id: "proxy", label: "Proxy request" },
  { id: "download", label: "Download test" },
];

/**
 * In-memory stand-in for the future Windows service. Nothing here opens a tunnel,
 * touches the network or persists beyond the page: it only simulates timing and state.
 */
export function createMockTunnelServiceAdapter(options: { stepMs?: number } = {}): TunnelServiceAdapter {
  const stepMs = options.stepMs ?? 550;
  let profiles = seedProfiles();
  let settings: Settings = { ...DEFAULT_SETTINGS };
  const logs: LogEntry[] = seedLogs();
  let connection: ConnectionSnapshot = { ...IDLE_CONNECTION };
  let nextLogId = logs.length + 1;
  let nextProfileId = 1;
  let operation = 0;
  let ticker: ReturnType<typeof setInterval> | null = null;
  const listeners = new Set<(event: ServiceEvent) => void>();

  const emit = (event: ServiceEvent) => listeners.forEach((listener) => listener(event));

  const log = (level: LogLevel, component: string, message: string) => {
    const entry: LogEntry = {
      id: nextLogId++,
      timestamp: Date.now(),
      level,
      component,
      message: redactSensitive(message),
    };
    logs.push(entry);
    emit({ type: "log", entry });
  };

  const setConnection = (next: ConnectionSnapshot) => {
    connection = next;
    emit({ type: "connection", snapshot: { ...connection } });
  };

  const emitProfiles = () => emit({ type: "profiles", profiles: profiles.map((p) => ({ ...p })) });

  const stopTicker = () => {
    if (ticker !== null) clearInterval(ticker);
    ticker = null;
  };

  const startTicker = () => {
    stopTicker();
    ticker = setInterval(() => {
      const downloadMbps = Math.max(0.4, 12.4 + (Math.random() - 0.5) * 6);
      const uploadMbps = Math.max(0.1, 1.8 + (Math.random() - 0.5) * 1.2);
      const base = connection.latencyMs ?? 50;
      setConnection({
        ...connection,
        downloadMbps,
        uploadMbps,
        sessionSeconds: connection.sessionSeconds + 1,
        bytesDown: connection.bytesDown + (downloadMbps * 1_000_000) / 8,
        bytesUp: connection.bytesUp + (uploadMbps * 1_000_000) / 8,
        latencyMs: Math.max(8, Math.round(base + (Math.random() - 0.5) * 6)),
      });
    }, 1000);
  };

  const findProfile = (profileId: string) => {
    const profile = profiles.find((p) => p.id === profileId);
    if (!profile) throw new Error("Profile not found");
    return profile;
  };

  const STEP_LOGS: Record<Exclude<ConnectStep, "connected">, string> = {
    preparing_adapter: "Preparing Wintun adapter",
    starting_core: "Starting tunnel core",
    configuring_routes: "Configuring routes",
    testing_connection: "Running proxy health check",
  };

  const failureFor = (profile: Profile): TunnelErrorCode | null => {
    if (settings.simulatedFailure !== "none") return settings.simulatedFailure;
    if (isBrokenHost(profile)) return "tls_failed";
    if (!profile.uuid) return "invalid_profile";
    return null;
  };

  const establish = async (profile: Profile, mode: "connect" | "reconnect") => {
    const token = ++operation;
    stopTicker();
    const failure = failureFor(profile);
    log("info", "tunnel", `${mode === "connect" ? "Connecting" : "Reconnecting"} to ${profile.name}`);
    if (mode === "reconnect") {
      setConnection({ ...IDLE_CONNECTION, status: "reconnecting", activeProfileId: profile.id });
      await delay(stepMs);
      if (token !== operation) return { ...connection };
    }
    for (const step of ["preparing_adapter", "starting_core", "configuring_routes", "testing_connection"] as const) {
      setConnection({ ...IDLE_CONNECTION, status: step, activeProfileId: profile.id });
      log("info", step === "testing_connection" ? "health" : step === "starting_core" ? "core" : "adapter", STEP_LOGS[step]);
      await delay(stepMs);
      if (token !== operation) return { ...connection };
      if (failure && TUNNEL_ERRORS[failure].failsAt === step) {
        const error = tunnelError(failure);
        log("error", "tunnel", `${error.title}: ${error.details}`);
        setConnection({ ...IDLE_CONNECTION, status: "error", activeProfileId: profile.id, error });
        return { ...connection };
      }
      if (step === "testing_connection") log("info", "health", "Proxy health check passed");
    }
    const latencyMs = profile.lastLatencyMs ?? between(35, 180);
    profiles = profiles.map((p) => (p.id === profile.id ? { ...p, lastUsedAt: Date.now(), lastLatencyMs: latencyMs } : p));
    emitProfiles();
    setConnection({ ...IDLE_CONNECTION, status: "connected", activeProfileId: profile.id, latencyMs });
    log("info", "tunnel", `Tunnel connected to ${profile.name} (simulated)`);
    startTicker();
    return { ...connection };
  };

  return {
    kind: "mock",

    async getStatus() {
      return { ...connection };
    },

    async connect(profileId) {
      return establish(findProfile(profileId), "connect");
    },

    async disconnect() {
      const token = ++operation;
      stopTicker();
      if (connection.status === "disconnected") return { ...connection };
      const wasError = connection.status === "error";
      const wasPreparing = connection.status !== "connected" && !wasError;
      setConnection({ ...IDLE_CONNECTION, status: "disconnecting", activeProfileId: connection.activeProfileId });
      log("info", "tunnel", wasError ? "Cleaning up after failed connection" : wasPreparing ? "Connection cancelled by user" : "Disconnecting");
      await delay(Math.round(stepMs * 0.7));
      if (token !== operation) return { ...connection };
      log("info", "adapter", "Routes removed, Wintun adapter released");
      setConnection({ ...IDLE_CONNECTION });
      return { ...connection };
    },

    async reconnect() {
      if (!connection.activeProfileId) throw new Error("No profile to reconnect to");
      return establish(findProfile(connection.activeProfileId), "reconnect");
    },

    async importProfile(vlessUrl) {
      const draft = parseVlessUrl(vlessUrl);
      await delay(350);
      const profile: Profile = {
        ...draft,
        id: `p-imported-${nextProfileId++}`,
        lastLatencyMs: null,
        lastUsedAt: null,
        isDefault: profiles.length === 0,
      };
      profiles = [...profiles, profile];
      emitProfiles();
      log("info", "config", `Imported profile "${profile.name}" from clipboard (${profile.address}:${profile.port})`);
      return { ...profile };
    },

    async testConnection(profileId, onProgress) {
      const profile = findProfile(profileId);
      const stages: TestStage[] = STAGES.map((s) => ({ ...s, status: "waiting", durationMs: null, detail: "" }));
      const publish = () => onProgress?.(stages.map((s) => ({ ...s })));
      const broken = isBrokenHost(profile);
      const base = profile.lastLatencyMs ?? between(40, 160);
      log("info", "diagnostics", `Connection test started for ${profile.name}`);
      publish();

      let failed = false;
      for (const stage of stages) {
        if (failed) {
          stage.status = "skipped";
          stage.detail = "Skipped because an earlier stage failed";
          continue;
        }
        stage.status = "running";
        publish();
        const wait = stage.id === "download" ? between(1200, 1900) : between(450, 950);
        await delay(wait);
        const durations: Record<TestStage["id"], number> = {
          dns: between(8, 30),
          tcp: base + between(-4, 6),
          tls: base * 2 + between(5, 25),
          proxy: base * 2 + between(20, 60),
          download: wait,
        };
        stage.durationMs = Math.max(1, durations[stage.id]);
        if (broken && stage.id === "tls") {
          stage.status = "failed";
          stage.detail = "Certificate has expired";
          failed = true;
        } else {
          stage.status = "passed";
          const details: Record<TestStage["id"], string> = {
            dns: `Resolved ${profile.address}`,
            tcp: `Port ${profile.port} is open`,
            tls: profile.security === "none" ? "No TLS configured for this profile" : `Negotiated TLS 1.3 (${profile.security})`,
            proxy: "VLESS request accepted",
            download: `${(8 + Math.random() * 10).toFixed(1)} Mbps over 2 MB sample`,
          };
          stage.detail = details[stage.id];
        }
        publish();
      }
      publish();

      const passed = (id: TestStage["id"]) => stages.find((s) => s.id === id)?.status === "passed";
      const averageLatencyMs = passed("tcp") ? Math.max(1, base + between(-3, 3)) : null;
      const allPassed = stages.every((s) => s.status === "passed");
      const summary = {
        serverReachable: passed("tcp"),
        tlsWorking: passed("tls"),
        proxyWorking: passed("proxy"),
        averageLatencyMs,
        recommendation: !allPassed ? "unusable" : (averageLatencyMs ?? 0) > 180 ? "usable" : "good",
      } as const;

      if (averageLatencyMs !== null) {
        profiles = profiles.map((p) => (p.id === profileId ? { ...p, lastLatencyMs: averageLatencyMs } : p));
        emitProfiles();
      }
      log(allPassed ? "info" : "error", "diagnostics", `Connection test for ${profile.name} ${allPassed ? "passed" : "failed"}`);
      return { profileId, stages: stages.map((s) => ({ ...s })), summary } satisfies TestReport;
    },

    async measureLatency(profileId) {
      const profile = findProfile(profileId);
      await delay(between(500, 1100));
      if (isBrokenHost(profile)) {
        log("warn", "tunnel", `Latency probe for ${profile.name} failed: TLS error`);
        return null;
      }
      const latency = Math.max(8, (profile.lastLatencyMs ?? between(40, 200)) + between(-6, 8));
      profiles = profiles.map((p) => (p.id === profileId ? { ...p, lastLatencyMs: latency } : p));
      emitProfiles();
      log("info", "tunnel", `Latency probe finished for ${profile.name}: ${latency} ms`);
      return latency;
    },

    async getProfiles() {
      await delay(250);
      return profiles.map((p) => ({ ...p }));
    },

    async saveProfile(input) {
      await delay(200);
      let saved: Profile;
      if (input.id) {
        saved = { ...(input as Profile) };
        profiles = profiles.map((p) => (p.id === saved.id ? saved : p));
        log("info", "config", `Profile "${saved.name}" updated`);
      } else {
        saved = {
          ...input,
          id: `p-manual-${nextProfileId++}`,
          lastLatencyMs: null,
          lastUsedAt: null,
          isDefault: profiles.length === 0,
        };
        profiles = [...profiles, saved];
        log("info", "config", `Profile "${saved.name}" added`);
      }
      emitProfiles();
      return { ...saved };
    },

    async setDefaultProfile(profileId) {
      findProfile(profileId);
      profiles = profiles.map((p) => ({ ...p, isDefault: p.id === profileId }));
      emitProfiles();
      log("info", "config", `Default profile set to "${findProfile(profileId).name}"`);
      return profiles.map((p) => ({ ...p }));
    },

    async deleteProfile(profileId) {
      const profile = findProfile(profileId);
      await delay(200);
      if (connection.activeProfileId === profileId) {
        operation++;
        stopTicker();
        setConnection({ ...IDLE_CONNECTION });
      }
      profiles = profiles.filter((p) => p.id !== profileId);
      const first = profiles[0];
      if (profile.isDefault && first) profiles = profiles.map((p) => ({ ...p, isDefault: p.id === first.id }));
      emitProfiles();
      log("warn", "config", `Profile "${profile.name}" deleted`);
    },

    async getSettings() {
      return { ...settings, customRoutingRules: [...settings.customRoutingRules] };
    },

    async saveSettings(next) {
      settings = { ...next, customRoutingRules: [...next.customRoutingRules] };
      // Auto-connect only works when the app starts with Windows.
      if (!settings.startWithWindows) settings.autoConnect = false;
      settings.anonymousDiagnostics = false;
      return { ...settings };
    },

    async getStats() {
      const { latencyMs, downloadMbps, uploadMbps, sessionSeconds, bytesDown, bytesUp } = connection;
      return { latencyMs, downloadMbps, uploadMbps, sessionSeconds, bytesDown, bytesUp };
    },

    async getAdapterStatus() {
      const s = connection.status;
      const adapterUp = s !== "disconnected" && s !== "preparing_adapter" && s !== "error";
      const coreUp = adapterUp && s !== "starting_core" && s !== "disconnecting";
      const tun = settings.vpnMode === "tun";
      return {
        adapterName: "EzioTunnel",
        adapterType: "Wintun" as const,
        adapterState: adapterUp ? ("active" as const) : ("inactive" as const),
        tunnelMode: tun ? "TUN / Full VPN" : "System proxy",
        dnsMode: settings.useVpnDns ? "VPN DNS" : "System DNS",
        routing: settings.globalMode ? "Global" : "Rule-based",
        core: coreUp ? ("running" as const) : ("stopped" as const),
        simulated: true,
      };
    },

    async getLogs() {
      return logs.map((entry) => ({ ...entry }));
    },

    subscribeToEvents(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
