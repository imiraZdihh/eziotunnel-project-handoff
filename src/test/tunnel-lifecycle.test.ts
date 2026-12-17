import { describe, expect, it } from "vitest";

import { createMockTunnelServiceAdapter } from "@/services/adapters/mock-tunnel-service-adapter";
import { DEFAULT_SETTINGS } from "@/services/mock-data";
import { TUNNEL_ERRORS } from "@/services/tunnel-state";
import type { TunnelErrorCode, ConnectionStatus } from "@/services/types";

const collect = (service: ReturnType<typeof createMockTunnelServiceAdapter>) => {
  const seen: ConnectionStatus[] = [];
  service.subscribeToEvents((e) => {
    if (e.type === "connection" && seen.at(-1) !== e.snapshot.status) seen.push(e.snapshot.status);
  });
  return seen;
};

describe("tunnel lifecycle (mock adapter)", () => {
  it.each(Object.keys(TUNNEL_ERRORS) as TunnelErrorCode[])("reports and cleans up %s", async (code) => {
    const service = createMockTunnelServiceAdapter({ stepMs: 1 });
    await service.saveSettings({ ...DEFAULT_SETTINGS, simulatedFailure: code });
    const result = await service.connect("p-de-fra-01");
    expect(result.status).toBe("error");
    expect(result.error?.code).toBe(code);
    await service.disconnect();
    expect((await service.getStatus()).status).toBe("disconnected");
    expect((await service.getAdapterStatus()).adapterState).toBe("inactive");
    expect((await service.getStats()).bytesDown).toBe(0);
  });

  it("reconnects through the same lifecycle", async () => {
    const service = createMockTunnelServiceAdapter({ stepMs: 1 });
    await service.connect("p-de-fra-01");
    const seen = collect(service);
    await service.reconnect();
    expect(seen).toEqual(["reconnecting", "preparing_adapter", "starting_core", "configuring_routes", "testing_connection", "connected"]);
    await service.disconnect();
  });

  it("connects through adapter, core, routes and test steps in order", async () => {
    const service = createMockTunnelServiceAdapter({ stepMs: 1 });
    const seen = collect(service);
    const result = await service.connect("p-de-fra-01");
    expect(result.status).toBe("connected");
    expect(seen).toEqual(["preparing_adapter", "starting_core", "configuring_routes", "testing_connection", "connected"]);
    await service.disconnect();
  });

  it("can be cancelled while preparing", async () => {
    const service = createMockTunnelServiceAdapter({ stepMs: 20 });
    const pending = service.connect("p-de-fra-01");
    await service.disconnect();
    await pending;
    expect((await service.getStatus()).status).toBe("disconnected");
  });

  it("fails at the step that matches the error", async () => {
    const service = createMockTunnelServiceAdapter({ stepMs: 1 });
    await service.saveSettings({ ...DEFAULT_SETTINGS, simulatedFailure: "route_failed" });
    const seen = collect(service);
    const result = await service.connect("p-de-fra-01");
    expect(result.status).toBe("error");
    expect(result.error?.code).toBe("route_failed");
    expect(seen).not.toContain("testing_connection");
  });

  it("never puts the profile UUID in errors or logs", async () => {
    const service = createMockTunnelServiceAdapter({ stepMs: 1 });
    const result = await service.connect("p-lab-expired");
    expect(result.error?.code).toBe("tls_failed");
    const text = JSON.stringify([result.error, await service.getLogs()]);
    expect(text).not.toContain("e4eaaaf2-d142-11e1-b3e4-080027620cdd");
  });

  it("turns auto-connect off when start with Windows is off", async () => {
    const service = createMockTunnelServiceAdapter({ stepMs: 1 });
    const saved = await service.saveSettings({ ...DEFAULT_SETTINGS, startWithWindows: false, autoConnect: true });
    expect(saved.autoConnect).toBe(false);
  });
});
