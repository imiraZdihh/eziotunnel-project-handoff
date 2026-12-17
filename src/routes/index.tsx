import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, ArrowDown, ArrowUp, ClipboardPaste, Clock, Database, Loader2, Power, RefreshCw, Server } from "lucide-react";
import { useState, type ReactNode } from "react";

import { ConnectionErrorPanel, ConnectStepper, TechnicalStatus } from "@/components/app/connection-panels";
import { ImportDialog } from "@/components/app/import-dialog";
import { Logo } from "@/components/app/logo";
import { EmptyState, Panel } from "@/components/app/page";
import { StatusLabel } from "@/components/app/status";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes, formatDuration, formatSpeed } from "@/lib/format";
import { isOnline, isPreparing } from "@/services/tunnel-state";
import type { ConnectionStatus } from "@/services/types";
import { useActiveProfile, useAppActions, useAppState } from "@/state/app-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — EzioTunnel" },
      { name: "description", content: "Connection status, live statistics and quick actions for EzioTunnel." },
      { property: "og:title", content: "Dashboard — EzioTunnel" },
      { property: "og:description", content: "Connection status, live statistics and quick actions for EzioTunnel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

const HEADLINE: Record<ConnectionStatus, string> = {
  disconnected: "Your connection is not protected",
  connected: "Traffic is routed through EzioTunnel",
  preparing_adapter: "Establishing a secure tunnel…",
  starting_core: "Establishing a secure tunnel…",
  configuring_routes: "Establishing a secure tunnel…",
  testing_connection: "Establishing a secure tunnel…",
  reconnecting: "Restoring the tunnel…",
  disconnecting: "Closing the tunnel…",
  error: "The connection could not be established",
};

function Stat({ icon, label, value, sub }: { icon: ReactNode; label: string; value: string; sub?: string }) {
  return (
    <Panel className="p-3.5">
      <div className="flex items-center gap-2 text-xs text-muted-foreground [&_svg]:size-3.5">
        {icon}
        {label}
      </div>
      <p className="mt-1.5 font-mono text-xl font-medium tabular-nums">{value}</p>
      {sub ? <p className="mt-0.5 font-mono text-xs text-muted-foreground tabular-nums">{sub}</p> : null}
    </Panel>
  );
}

function Dashboard() {
  const { ready, connection, profiles, selectedProfileId } = useAppState();
  const actions = useAppActions();
  const profile = useActiveProfile();
  const [importOpen, setImportOpen] = useState(false);

  const { status } = connection;
  const busy = isPreparing(status);
  const online = isOnline(status);
  const live = status === "connected";

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-5">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Logo className="size-8" />
          <div>
            <h1 className="text-lg leading-tight font-semibold tracking-tight">EzioTunnel</h1>
            <p className="text-xs text-muted-foreground">VLESS over TLS client</p>
          </div>
        </div>
        {ready ? <StatusLabel status={status} className="text-sm" /> : <Skeleton className="h-5 w-28" />}
      </header>

      {!ready ? (
        <>
          <Skeleton className="h-64 w-full rounded-lg" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
          </div>
        </>
      ) : profiles.length === 0 ? (
        <EmptyState
          icon={<Server />}
          title="No profiles yet"
          description="Import a VLESS link from your clipboard to add your first server."
          action={<Button onClick={() => setImportOpen(true)}><ClipboardPaste /> Import from clipboard</Button>}
        />
      ) : (
        <>
          <Panel className="flex flex-col items-center gap-4 px-6 py-8 text-center">
            <StatusLabel status={status} className="text-base" />
            <p className="text-xs text-warning">Simulated prototype — this browser is not connected to a VPN.</p>
            <div>
              <p className="text-xl font-semibold tracking-tight">{HEADLINE[status]}</p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {profile ? (
                  <>
                    <span className="text-foreground">{profile.name}</span> · {profile.location}
                    {" — "}
                    <span className="font-mono tabular-nums">
                      {live && connection.latencyMs !== null
                        ? `${connection.latencyMs} ms`
                        : profile.lastLatencyMs !== null
                          ? `last ${profile.lastLatencyMs} ms`
                          : "latency unknown"}
                    </span>
                  </>
                ) : (
                  "No profile selected"
                )}
              </p>
            </div>

            {busy ? <ConnectStepper status={status} /> : null}

            {status === "error" && connection.error ? (
              <ConnectionErrorPanel
                error={connection.error}
                onRetry={() => void actions.connect(connection.activeProfileId ?? undefined)}
                onCleanup={() => void actions.disconnect()}
              />
            ) : null}

            <div className="flex flex-wrap items-center justify-center gap-2">
              {online ? (
                <Button size="lg" variant="secondary" className="h-12 min-w-52 text-base" onClick={() => void actions.disconnect()}>
                  {busy ? <Loader2 className="animate-spin" /> : <Power />}
                  {busy ? "Cancel" : "Disconnect"}
                </Button>
              ) : status === "error" ? null : (
                <Button size="lg" className="h-12 min-w-52 text-base" disabled={!selectedProfileId || status === "disconnecting"} onClick={() => void actions.connect()}>
                  {status === "disconnecting" ? <Loader2 className="animate-spin" /> : <Power />}
                  {status === "disconnecting" ? "Disconnecting…" : "Connect"}
                </Button>
              )}
              {live ? (
                <Button size="lg" variant="outline" className="h-12" onClick={() => void actions.reconnect()}>
                  <RefreshCw /> Reconnect
                </Button>
              ) : null}
            </div>

            {!online && status !== "disconnecting" ? (
              <div className="flex items-center gap-2 text-sm">
                <label htmlFor="dash-profile" className="text-muted-foreground">Profile</label>
                <Select value={selectedProfileId ?? ""} onValueChange={actions.selectProfile}>
                  <SelectTrigger id="dash-profile" className="h-8 w-64"><SelectValue placeholder="Choose a profile" /></SelectTrigger>
                  <SelectContent>
                    {profiles.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name} · {p.location}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </Panel>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat icon={<ArrowDown />} label="Download" value={live ? formatSpeed(connection.downloadMbps) : "—"} />
            <Stat icon={<ArrowUp />} label="Upload" value={live ? formatSpeed(connection.uploadMbps) : "—"} />
            <Stat icon={<Clock />} label="Session" value={live ? formatDuration(connection.sessionSeconds) : "—"} />
            <Stat
              icon={<Database />}
              label="Data transferred"
              value={live ? formatBytes(connection.bytesDown + connection.bytesUp) : "—"}
              sub={live ? `↓ ${formatBytes(connection.bytesDown)}  ↑ ${formatBytes(connection.bytesUp)}` : "No active session"}
            />
          </div>

          <TechnicalStatus />
        </>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setImportOpen(true)}><ClipboardPaste /> Import from clipboard</Button>
        <Button variant="outline" asChild><Link to="/test"><Activity /> Test connection</Link></Button>
        <Button variant="outline" asChild><Link to="/profiles"><Server /> Open profiles</Link></Button>
      </div>

      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  );
}
