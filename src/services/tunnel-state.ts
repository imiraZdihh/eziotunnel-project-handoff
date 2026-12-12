import type { ConnectionStatus, TunnelError, TunnelErrorCode } from "./types";

/** Human-readable message for every tunnel state. */
export const STATUS_MESSAGE: Record<ConnectionStatus, string> = {
  disconnected: "Disconnected",
  preparing_adapter: "Preparing Wintun adapter",
  starting_core: "Starting tunnel core",
  configuring_routes: "Configuring secure routes",
  testing_connection: "Testing proxy connection",
  connected: "Connected",
  disconnecting: "Disconnecting",
  reconnecting: "Reconnecting",
  error: "Connection failed",
};

export type ConnectStep = "preparing_adapter" | "starting_core" | "configuring_routes" | "testing_connection" | "connected";

/** Visible order of the connect lifecycle. */
export const CONNECT_STEPS: Array<{ id: ConnectStep; label: string }> = [
  { id: "preparing_adapter", label: "Preparing virtual adapter" },
  { id: "starting_core", label: "Starting tunnel core" },
  { id: "configuring_routes", label: "Configuring routes" },
  { id: "testing_connection", label: "Testing connection" },
  { id: "connected", label: "Connected" },
];

const PREPARING: ReadonlySet<ConnectionStatus> = new Set([
  "preparing_adapter",
  "starting_core",
  "configuring_routes",
  "testing_connection",
  "reconnecting",
]);

/** A connect is under way and can still be cancelled. */
export const isPreparing = (status: ConnectionStatus) => PREPARING.has(status);
/** Any state where the tunnel is up or on its way up or down. */
export const isBusy = (status: ConnectionStatus) => isPreparing(status) || status === "disconnecting";
export const isOnline = (status: ConnectionStatus) => status === "connected" || isPreparing(status);

type ErrorDef = Omit<TunnelError, "code"> & { failsAt: Exclude<ConnectStep, "connected"> };

/** Catalogue of service errors. Details are sanitized: no UUIDs, keys or share links. */
export const TUNNEL_ERRORS: Record<TunnelErrorCode, ErrorDef> = {
  service_unavailable: {
    title: "EzioTunnel service is not running",
    details: "Named pipe \\\\.\\pipe\\eziotunnel did not respond within 5 s. Start the EzioTunnel service or reinstall the app.",
    failsAt: "preparing_adapter",
  },
  wintun_unavailable: {
    title: "Wintun driver unavailable",
    details: "WintunCreateAdapter failed: the wintun.dll driver could not be loaded (ERROR_MOD_NOT_FOUND).",
    failsAt: "preparing_adapter",
  },
  permission_required: {
    title: "Administrator permission required",
    details: "Creating the virtual adapter needs elevated rights (ERROR_ACCESS_DENIED). Run the EzioTunnel service as LocalSystem.",
    failsAt: "preparing_adapter",
  },
  invalid_profile: {
    title: "Invalid VLESS profile",
    details: "Core rejected the outbound configuration: missing or malformed user id. Edit or re-import the profile.",
    failsAt: "starting_core",
  },
  core_failed: {
    title: "Tunnel core failed to start",
    details: "Core process exited with code 1 before reporting ready. See Logs for the sanitized core output.",
    failsAt: "starting_core",
  },
  route_failed: {
    title: "Route configuration failed",
    details: "Could not add the default route via the EzioTunnel adapter (CreateIpForwardEntry2 returned ERROR_OBJECT_ALREADY_EXISTS).",
    failsAt: "configuring_routes",
  },
  dns_failed: {
    title: "DNS configuration failed",
    details: "Could not assign VPN DNS servers to the EzioTunnel adapter. DNS leak protection was not applied.",
    failsAt: "configuring_routes",
  },
  tls_failed: {
    title: "TLS handshake failed",
    details: "The server certificate has expired or does not match the configured SNI.",
    failsAt: "testing_connection",
  },
  proxy_failed: {
    title: "Proxy request failed",
    details: "Health check through the tunnel returned no response within the connection timeout.",
    failsAt: "testing_connection",
  },
  kill_switch_blocked: {
    title: "Kill switch blocked traffic",
    details: "Firewall rules blocked traffic outside the tunnel while it was not ready. Retry, or disconnect to clean up the rules.",
    failsAt: "testing_connection",
  },
};

export const tunnelError = (code: TunnelErrorCode): TunnelError => {
  const { title, details } = TUNNEL_ERRORS[code];
  return { code, title, details };
};
