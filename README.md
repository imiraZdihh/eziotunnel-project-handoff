# EzioTunnel prototype

Browser-only mock of a Windows VLESS client. No browser traffic is protected and no native adapter, route, driver or core process is created.

## Local development

```sh
bun install
bun run dev
bun run test --maxWorkers=2
```

## Service integration

All tunnel operations use `TunnelServiceAdapter` in `src/services/types.ts`. `src/services/index.ts` selects the implementation; screens use the shared store and never import the mock.

Today `createMockTunnelServiceAdapter` simulates lifecycle and stats in memory. Settings and profiles reset on reload. Settings → Advanced → Simulate a service error exercises ten sanitized error scenarios. A `.invalid` sample host also demonstrates TLS failure.

Future architecture:

```text
EzioTunnel UI
  → local authenticated Windows named-pipe service
  → Wintun virtual adapter
  → sing-box or Xray-core
  → VLESS over TLS server
```

`src/services/adapters/windows-named-pipe-service-adapter.ts` is a documented, nonfunctional placeholder. Implement it in the native application, authenticate the local pipe, and map service notifications to `TunnelEvent`. The native service alone owns adapter, core, routing and DNS operations. Do not use a remote API or cloud service.

The mock emits preparing_adapter → starting_core → configuring_routes → testing_connection → connected. Disconnect cancels pending work, simulates cleanup and returns to disconnected. Reconnect repeats the lifecycle. Errors include sanitized technical details, retry and cleanup actions, with diagnostics in Logs.

Windows startup and auto-connect are separate. Auto-connect is disabled when Windows startup is off; the UI shows its default profile. Startup preview is expected native behavior, not browser automation. No accounts, analytics or telemetry are used. Logs redact credentials and share links.
