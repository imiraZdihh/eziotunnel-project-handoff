import type { ConnectionSnapshot, LogEntry, Profile, Settings } from "./types";

/** Fixed reference time so seed data renders identically on server and client. */
export const SEED_NOW = Date.UTC(2026, 11, 11, 12, 40, 0);
const HOUR = 3_600_000;

/** Sample share link shown in the import dialog. Credentials are fake. */
export const SAMPLE_VLESS_URL =
  "vless://3f8a1c52-7b6e-4d19-9a40-c2e5d7f01b86@nl-ams-02.eziotunnel.example:443?encryption=none&security=reality&type=tcp&sni=www.microsoft.com&fp=chrome&pbk=Zk3vQ9w1TnR8uYb2LxC5pHs7JdE0aGmF4oVtNqWiKy8&sid=6ba85179e30d4fc2&flow=xtls-rprx-vision&spx=%2F#Netherlands%20%E2%80%94%20Amsterdam%2002";

function profile(p: Partial<Profile> & Pick<Profile, "id" | "name" | "location" | "address" | "uuid">): Profile {
  return {
    port: 443,
    encryption: "none",
    security: "tls",
    transport: "tcp",
    host: "",
    path: "",
    sni: p.address,
    fingerprint: "chrome",
    publicKey: "",
    shortId: "",
    flow: "",
    alpn: [],
    headerType: "none",
    allowInsecure: false,
    extraParams: {},
    lastLatencyMs: null,
    lastUsedAt: null,
    isDefault: false,
    ...p,
  };
}

export function seedProfiles(): Profile[] {
  return [
    profile({
      id: "p-de-fra-01",
      name: "Frankfurt 01",
      location: "Germany",
      address: "de-fra-01.eziotunnel.example",
      uuid: "b1946ac9-2f3d-4c7e-8a15-0e6d9f3c7a21",
      flow: "xtls-rprx-vision",
      lastLatencyMs: 42,
      lastUsedAt: SEED_NOW - 2 * HOUR,
      isDefault: true,
    }),
    profile({
      id: "p-sg-sin-03",
      name: "Singapore 03",
      location: "Singapore",
      address: "sg-sin-03.eziotunnel.example",
      uuid: "5d41402a-bc4b-4a76-b971-9d911017c592",
      transport: "ws",
      host: "sg-sin-03.eziotunnel.example",
      path: "/stream",
      lastLatencyMs: 68,
      lastUsedAt: SEED_NOW - 26 * HOUR,
    }),
    profile({
      id: "p-us-nyc-02",
      name: "New York 02",
      location: "United States",
      address: "us-nyc-02.eziotunnel.example",
      port: 8443,
      uuid: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      security: "reality",
      sni: "www.cloudflare.com",
      publicKey: "Hq2bX7mVtP4sKd9LrC1yNw6ZeFoJ3uGa8iTnR5vAxY0",
      shortId: "a41c9e07d2b65f38",
      flow: "xtls-rprx-vision",
      lastLatencyMs: 214,
      lastUsedAt: SEED_NOW - 9 * 24 * HOUR,
    }),
    profile({
      id: "p-lab-expired",
      name: "Lab — expired certificate",
      location: "Test server",
      // The mock service fails the TLS stage for *.invalid hosts so the error states can be seen.
      address: "lab-01.eziotunnel.invalid",
      uuid: "e4eaaaf2-d142-11e1-b3e4-080027620cdd",
      transport: "grpc",
      path: "tunnel",
    }),
  ];
}

export const DEFAULT_SETTINGS: Settings = {
  startWithWindows: true,
  autoConnect: false,
  startMinimized: false,
  connectOnUntrustedWifi: false,
  showNotifications: true,
  rememberLastProfile: true,
  vpnMode: "tun",
  connectionTimeoutSec: 15,
  autoReconnect: true,
  maxReconnectAttempts: 5,
  reconnectDelaySec: 3,
  keepAlive: true,
  globalMode: true,
  bypassPrivateNetworks: true,
  bypassLocalNetwork: true,
  customRoutingRules: ["domain:intranet.example → direct", "geoip:private → direct"],
  useVpnDns: true,
  customDnsServer: "",
  preventDnsLeaks: true,
  blockLanWhileConnected: false,
  killSwitch: true,
  clearClipboardAfterImport: true,
  storeProfilesLocallyOnly: true,
  anonymousDiagnostics: false,
  logLevel: "info",
  enableMux: false,
  trafficSniffing: true,
  allowInsecureTls: false,
  localSocksPort: 10808,
  simulatedFailure: "none",
};

export const IDLE_CONNECTION: ConnectionSnapshot = {
  status: "disconnected",
  activeProfileId: null,
  error: null,
  latencyMs: null,
  downloadMbps: 0,
  uploadMbps: 0,
  sessionSeconds: 0,
  bytesDown: 0,
  bytesUp: 0,
};

export function seedLogs(): LogEntry[] {
  const rows: Array<[number, LogEntry["level"], string, string]> = [
    [-190_000, "info", "app", "EzioTunnel 0.1.0-prototype started (mock service adapter)"],
    [-189_600, "info", "service", "Service adapter ready: transport=mock, named pipe not attached"],
    [-189_200, "debug", "config", "Loaded 4 profiles from local mock store"],
    [-189_000, "info", "settings", "Settings loaded: mode=tun, kill switch=on, auto-connect=off"],
    [-120_000, "info", "tunnel", "Latency probe finished for Frankfurt 01: 42 ms"],
    [-119_400, "info", "tunnel", "Latency probe finished for Singapore 03: 68 ms"],
    [-118_900, "warn", "tunnel", "Latency probe for New York 02 is high: 214 ms"],
    [-118_200, "error", "tls", "Handshake with lab-01.eziotunnel.invalid failed: certificate has expired"],
    [-60_000, "debug", "dns", "Resolver set to tunnel DNS, leak protection enabled"],
    [-30_000, "info", "tray", "Tray icon registered, status=disconnected"],
  ];
  return rows.map(([offset, level, component, message], i) => ({
    id: i + 1,
    timestamp: SEED_NOW + offset,
    level,
    component,
    message,
  }));
}
