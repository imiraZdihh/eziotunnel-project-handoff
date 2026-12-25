export type ConnectionStatus =
  | "disconnected"
  | "preparing_adapter"
  | "starting_core"
  | "configuring_routes"
  | "testing_connection"
  | "connected"
  | "disconnecting"
  | "reconnecting"
  | "error";

export type TunnelErrorCode =
  | "wintun_unavailable"
  | "permission_required"
  | "core_failed"
  | "invalid_profile"
  | "tls_failed"
  | "proxy_failed"
  | "route_failed"
  | "dns_failed"
  | "service_unavailable"
  | "kill_switch_blocked";

/** Error reported by the service. Never contains UUIDs, keys or full vless:// links. */
export interface TunnelError {
  code: TunnelErrorCode;
  title: string;
  /** Sanitized technical details, shown in an expandable section. */
  details: string;
}

export type SecurityMode = "tls" | "reality" | "none";

export interface Profile {
  id: string;
  name: string;
  location: string;
  address: string;
  port: number;
  /** Sensitive. Never render or log unmasked. */
  uuid: string;
  encryption: string;
  security: SecurityMode;
  transport: string;
  host: string;
  path: string;
  sni: string;
  fingerprint: string;
  /** Sensitive (REALITY public key). */
  publicKey: string;
  /** Sensitive (REALITY short id). */
  shortId: string;
  flow: string;
  alpn: string[];
  headerType: string;
  allowInsecure: boolean;
  /** URL parameters the client does not understand yet, kept verbatim. */
  extraParams: Record<string, string>;
  lastLatencyMs: number | null;
  lastUsedAt: number | null;
  isDefault: boolean;
}

export type ProfileDraft = Omit<Profile, "id" | "lastLatencyMs" | "lastUsedAt" | "isDefault">;

export interface ConnectionSnapshot {
  status: ConnectionStatus;
  activeProfileId: string | null;
  error: TunnelError | null;
  latencyMs: number | null;
  downloadMbps: number;
  uploadMbps: number;
  sessionSeconds: number;
  bytesDown: number;
  bytesUp: number;
}

export type VpnMode = "tun" | "system-proxy";
export type LogLevel = "debug" | "info" | "warn" | "error";

export interface Settings {
  // General
  startWithWindows: boolean;
  autoConnect: boolean;
  startMinimized: boolean;
  connectOnUntrustedWifi: boolean;
  showNotifications: boolean;
  rememberLastProfile: boolean;
  // Connection
  vpnMode: VpnMode;
  connectionTimeoutSec: number;
  autoReconnect: boolean;
  maxReconnectAttempts: number;
  reconnectDelaySec: number;
  keepAlive: boolean;
  // Routing
  globalMode: boolean;
  bypassPrivateNetworks: boolean;
  bypassLocalNetwork: boolean;
  customRoutingRules: string[];
  // DNS
  useVpnDns: boolean;
  customDnsServer: string;
  preventDnsLeaks: boolean;
  // Privacy
  blockLanWhileConnected: boolean;
  killSwitch: boolean;
  clearClipboardAfterImport: boolean;
  storeProfilesLocallyOnly: boolean;
  anonymousDiagnostics: boolean;
  // Advanced
  logLevel: LogLevel;
  enableMux: boolean;
  trafficSniffing: boolean;
  allowInsecureTls: boolean;
  localSocksPort: number;
  /** Prototype only: force the mock service to fail with this error on the next connects. */
  simulatedFailure: TunnelErrorCode | "none";
}

export interface TunnelStats {
  latencyMs: number | null;
  downloadMbps: number;
  uploadMbps: number;
  sessionSeconds: number;
  bytesDown: number;
  bytesUp: number;
}

/** Virtual adapter and routing state as reported by the service. */
export interface AdapterStatus {
  adapterName: string;
  adapterType: "Wintun";
  adapterState: "active" | "inactive";
  tunnelMode: string;
  dnsMode: string;
  routing: string;
  core: "running" | "stopped";
  /** True while the values come from the mock service rather than a real Windows service. */
  simulated: boolean;
}

/** Result of a connection test (alias kept for the native contract naming). */
export type ConnectionTestResult = TestReport;
export type AppSettings = Settings;
export type TunnelState = ConnectionSnapshot;

export interface LogEntry {
  id: number;
  timestamp: number;
  level: LogLevel;
  component: string;
  message: string;
}

export type TestStageId = "dns" | "tcp" | "tls" | "proxy" | "download";
export type TestStageStatus = "waiting" | "running" | "passed" | "failed" | "skipped";

export interface TestStage {
  id: TestStageId;
  label: string;
  status: TestStageStatus;
  durationMs: number | null;
  detail: string;
}

export interface TestSummary {
  serverReachable: boolean;
  tlsWorking: boolean;
  proxyWorking: boolean;
  averageLatencyMs: number | null;
  recommendation: "good" | "usable" | "unusable";
}

export interface TestReport {
  profileId: string;
  stages: TestStage[];
  summary: TestSummary;
}

export type TunnelEvent = ServiceEvent;
export type ServiceEvent =
  | { type: "connection"; snapshot: ConnectionSnapshot }
  | { type: "profiles"; profiles: Profile[] }
  | { type: "log"; entry: LogEntry };

/**
 * The only boundary between the UI and the tunnel backend.
 * Today: MockTunnelServiceAdapter (in memory). Later: WindowsNamedPipeServiceAdapter,
 * talking to the EzioTunnel Windows service (Wintun adapter + sing-box/Xray core).
 * Every method is async and returns plain data so the swap needs no UI changes.
 */
export interface TunnelServiceAdapter {
  /** Identifies the implementation so the UI can label simulated status. */
  readonly kind: "mock" | "windows-named-pipe";
  getStatus(): Promise<ConnectionSnapshot>;
  connect(profileId: string): Promise<ConnectionSnapshot>;
  /** Also cancels a connect that is still being prepared, and cleans up after an error. */
  disconnect(): Promise<ConnectionSnapshot>;
  reconnect(): Promise<ConnectionSnapshot>;
  importProfile(vlessUrl: string): Promise<Profile>;
  testConnection(profileId: string, onProgress?: (stages: TestStage[]) => void): Promise<TestReport>;
  measureLatency(profileId: string): Promise<number | null>;
  getProfiles(): Promise<Profile[]>;
  saveProfile(profile: Profile | (ProfileDraft & { id?: undefined })): Promise<Profile>;
  setDefaultProfile(profileId: string): Promise<Profile[]>;
  deleteProfile(profileId: string): Promise<void>;
  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<Settings>;
  getStats(): Promise<TunnelStats>;
  getAdapterStatus(): Promise<AdapterStatus>;
  getLogs(): Promise<LogEntry[]>;
  subscribeToEvents(callback: (event: TunnelEvent) => void): () => void;
}

/** @deprecated name; use TunnelServiceAdapter. */
export type TunnelService = TunnelServiceAdapter;
