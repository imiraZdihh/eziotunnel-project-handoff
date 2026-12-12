import type { TunnelServiceAdapter } from "../types";

/**
 * Placeholder for the real backend. Not functional in the browser.
 *
 * TODO(native): implement every TunnelServiceAdapter method as a request/response over a
 * local, authenticated Windows named pipe (e.g. \\.\pipe\eziotunnel) served by the
 * EzioTunnel Windows service. The service owns the Wintun adapter, routes, DNS and the
 * sing-box/Xray-core process; the UI never touches them directly.
 * - Authenticate the pipe client (ACL limited to the signed-in user + per-session token).
 * - Map service lifecycle notifications to TunnelEvent and deliver them via subscribeToEvents.
 * - Never send or log UUIDs, keys or full vless:// links back to the UI unmasked.
 * - No remote API, cloud database, accounts, analytics or telemetry.
 */
export function createWindowsNamedPipeServiceAdapter(): TunnelServiceAdapter {
  throw new Error("WindowsNamedPipeServiceAdapter is only available in the native Windows app.");
}
