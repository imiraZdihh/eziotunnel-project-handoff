import { Link } from "@tanstack/react-router";
import { AlertTriangle, Check, ChevronDown, Cpu, Loader2, RefreshCw, Stethoscope, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Panel } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { CONNECT_STEPS } from "@/services/tunnel-state";
import type { AdapterStatus, ConnectionStatus, TunnelError } from "@/services/types";
import { useAppState, useTunnelService } from "@/state/app-store";

/** Progress of the Wintun + core lifecycle while a connect is under way. */
export function ConnectStepper({ status }: { status: ConnectionStatus }) {
  const current = status === "reconnecting" ? -1 : CONNECT_STEPS.findIndex((s) => s.id === status);
  return (
    <ol aria-label="Connection progress" className="grid w-full max-w-2xl grid-cols-5 gap-2 text-left">
      {CONNECT_STEPS.map((step, i) => {
        const state = i < current ? "done" : i === current ? "active" : "waiting";
        return (
          <li key={step.id} aria-current={state === "active" ? "step" : undefined} className="flex flex-col gap-1.5">
            <span className={cn("h-1 rounded-full", state === "done" ? "bg-success" : state === "active" ? "animate-pulse bg-warning" : "bg-muted")} />
            <span className={cn("flex items-center gap-1 text-xs", state === "waiting" ? "text-muted-foreground" : "text-foreground")}>
              {state === "done" ? <Check className="size-3 shrink-0 text-success" /> : state === "active" ? <Loader2 className="size-3 shrink-0 animate-spin text-warning" /> : null}
              <span className="min-w-0">{i + 1}. {step.label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function ConnectionErrorPanel({ error, onRetry, onCleanup }: { error: TunnelError; onRetry: () => void; onCleanup: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div role="alert" className="w-full max-w-lg rounded-md border border-destructive/40 bg-destructive/10 p-3 text-left">
      <p className="flex items-start gap-2 font-medium text-destructive">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        {error.title}
      </p>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
          Technical details
        </CollapsibleTrigger>
        <CollapsibleContent>
          <p className="mt-2 rounded-sm bg-background/60 px-2 py-1.5 font-mono text-xs break-words text-muted-foreground">
            [{error.code}] {error.details}
          </p>
        </CollapsibleContent>
      </Collapsible>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={onRetry}><RefreshCw /> Retry</Button>
        <Button size="sm" variant="outline" onClick={onCleanup}><Trash2 /> Disconnect and clean up</Button>
        <Button size="sm" variant="ghost" asChild><Link to="/logs"><Stethoscope /> Open diagnostics</Link></Button>
      </div>
    </div>
  );
}

/** Adapter and routing state from the service; labelled as simulated when the mock answers. */
export function TechnicalStatus() {
  const service = useTunnelService();
  const { connection, settings } = useAppState();
  const [info, setInfo] = useState<AdapterStatus | null>(null);
  useEffect(() => {
    let live = true;
    void service.getAdapterStatus().then((next) => { if (live) setInfo(next); });
    return () => { live = false; };
  }, [service, connection.status, settings.vpnMode, settings.useVpnDns, settings.globalMode]);

  const rows: Array<[string, string]> = info
    ? [
        ["Adapter", info.adapterName],
        ["Adapter type", info.adapterType],
        ["Adapter state", info.adapterState === "active" ? "Active" : "Inactive"],
        ["Tunnel mode", info.tunnelMode],
        ["DNS mode", info.dnsMode],
        ["Routing", info.routing],
        ["Core", info.core === "running" ? "Running" : "Stopped"],
      ]
    : [];

  return (
    <Panel>
      <Collapsible>
        <CollapsibleTrigger className="group flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium">
          <Cpu className="size-4 text-muted-foreground" />
          Adapter and routing status
          {info?.simulated ? <span className="rounded-sm bg-warning/15 px-1.5 py-0.5 text-[11px] font-medium text-warning">Simulated</span> : null}
          <ChevronDown className="ml-auto size-4 transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 border-t px-4 py-3 sm:grid-cols-4">
            {rows.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</dt>
                <dd className="truncate font-mono text-sm">{value}</dd>
              </div>
            ))}
          </dl>
          {info?.simulated ? (
            <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
              These values are simulated by the prototype. No Wintun adapter, route or DNS change exists on this PC.
            </p>
          ) : null}
        </CollapsibleContent>
      </Collapsible>
    </Panel>
  );
}
