import { createMockTunnelServiceAdapter } from "./adapters/mock-tunnel-service-adapter";
import type { TunnelServiceAdapter } from "./types";

/**
 * The single place that picks the service implementation. Screens never import an adapter.
 * Swap to createWindowsNamedPipeServiceAdapter() in the native build.
 */
export function createTunnelServiceAdapter(): TunnelServiceAdapter {
  return createMockTunnelServiceAdapter();
}
