import { createFileRoute } from "@tanstack/react-router";
import { Check, CircleDashed, Loader2, Minus, Play, Server, X } from "lucide-react";
import { useState } from "react";

import { EmptyState, Page, Panel } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { TestReport, TestStage, TestStageStatus } from "@/services/types";
import { useAppState, useTunnelService } from "@/state/app-store";

export const Route = createFileRoute("/test")({
  head: () => ({
    meta: [
      { title: "Connection test — EzioTunnel" },
      { name: "description", content: "Step-by-step diagnostics for a VLESS profile: DNS, TCP, TLS, proxy and download." },
      { property: "og:title", content: "Connection test — EzioTunnel" },
      { property: "og:description", content: "Step-by-step diagnostics for a VLESS profile: DNS, TCP, TLS, proxy and download." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TestPage,
});

const IDLE_STAGES: TestStage[] = [
  { id: "dns", label: "DNS lookup" },
  { id: "tcp", label: "TCP connection" },
  { id: "tls", label: "TLS handshake" },
  { id: "proxy", label: "Proxy request" },
  { id: "download", label: "Download test" },
].map((s) => ({ ...s, status: "waiting", durationMs: null, detail: "" }) as TestStage);

const STAGE_META: Record<TestStageStatus, { label: string; className: string }> = {
  waiting: { label: "Waiting", className: "text-muted-foreground" },
  running: { label: "Running", className: "text-warning" },
  passed: { label: "Passed", className: "text-success" },
  failed: { label: "Failed", className: "text-destructive" },
  skipped: { label: "Skipped", className: "text-muted-foreground" },
};

function StageIcon({ status }: { status: TestStageStatus }) {
  if (status === "running") return <Loader2 className="size-4 animate-spin text-warning" />;
  if (status === "passed") return <Check className="size-4 text-success" />;
  if (status === "failed") return <X className="size-4 text-destructive" />;
  if (status === "skipped") return <Minus className="size-4 text-muted-foreground" />;
  return <CircleDashed className="size-4 text-muted-foreground" />;
}

function Verdict({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
      <span>{label}</span>
      <span className={`inline-flex items-center gap-1.5 font-medium ${ok ? "text-success" : "text-destructive"}`}>
        {ok ? <Check className="size-4" /> : <X className="size-4" />} {ok ? "Yes" : "No"}
      </span>
    </div>
  );
}

const RECOMMENDATION = {
  good: { text: "Good to use", className: "text-success" },
  usable: { text: "Usable, but latency is high", className: "text-warning" },
  unusable: { text: "Do not use until the failure is fixed", className: "text-destructive" },
} as const;

function TestPage() {
  const { ready, profiles, selectedProfileId } = useAppState();
  const service = useTunnelService();
  const [picked, setPicked] = useState<string | null>(null);
  const [stages, setStages] = useState<TestStage[]>(IDLE_STAGES);
  const [report, setReport] = useState<TestReport | null>(null);
  const [running, setRunning] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const profileId = profiles.some((p) => p.id === picked) ? picked : selectedProfileId;
  const profile = profiles.find((p) => p.id === profileId) ?? null;

  const run = async () => {
    if (!profile) return;
    setRunning(true);
    setReport(null);
    setFailure(null);
    try {
      setReport(await service.testConnection(profile.id, setStages));
    } catch {
      setFailure("The test could not be started. Check that the profile still exists.");
    } finally {
      setRunning(false);
    }
  };

  const reset = (id: string) => {
    setPicked(id);
    setStages(IDLE_STAGES);
    setReport(null);
    setFailure(null);
  };

  if (ready && profiles.length === 0) {
    return (
      <Page title="Connection test" description="Check each step of the path to a server.">
        <EmptyState icon={<Server />} title="Nothing to test" description="Add or import a profile first, then run diagnostics against it." />
      </Page>
    );
  }

  return (
    <Page
      title="Connection test"
      description="Check each step of the path to a server. Results are simulated in this prototype."
      actions={
        <>
          <Select value={profileId ?? ""} onValueChange={reset} disabled={running || !ready}>
            <SelectTrigger className="h-9 w-60" aria-label="Profile to test"><SelectValue placeholder="Choose a profile" /></SelectTrigger>
            <SelectContent>
              {profiles.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button onClick={() => void run()} disabled={running || !profile}>
            {running ? <Loader2 className="animate-spin" /> : <Play />} {running ? "Testing…" : report ? "Run again" : "Run test"}
          </Button>
        </>
      }
    >
      {failure ? (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{failure}</p>
      ) : null}

      <Panel>
        <ol className="divide-y" aria-live="polite">
          {stages.map((stage, index) => (
            <li key={stage.id} className="grid grid-cols-[auto_minmax(0,1fr)_6rem_5rem] items-center gap-3 px-4 py-3">
              <StageIcon status={stage.status} />
              <div className="min-w-0">
                <p className="text-sm font-medium">{index + 1}. {stage.label}</p>
                <p className="truncate text-xs text-muted-foreground">{stage.detail || (stage.status === "running" ? "In progress…" : " ")}</p>
              </div>
              <span className={`text-sm ${STAGE_META[stage.status].className}`}>{STAGE_META[stage.status].label}</span>
              <span className="text-right font-mono text-sm text-muted-foreground tabular-nums">
                {stage.durationMs === null ? "—" : `${stage.durationMs} ms`}
              </span>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel>
        <h2 className="border-b px-4 py-2.5 text-sm font-medium">Summary</h2>
        {report ? (
          <div className="divide-y">
            <Verdict label="Server reachable" ok={report.summary.serverReachable} />
            <Verdict label="TLS working" ok={report.summary.tlsWorking} />
            <Verdict label="Proxy working" ok={report.summary.proxyWorking} />
            <div className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
              <span>Average latency</span>
              <span className="font-mono tabular-nums">{report.summary.averageLatencyMs === null ? "—" : `${report.summary.averageLatencyMs} ms`}</span>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
              <span>Recommended status</span>
              <span className={`font-medium ${RECOMMENDATION[report.summary.recommendation].className}`}>
                {RECOMMENDATION[report.summary.recommendation].text}
              </span>
            </div>
          </div>
        ) : (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            {running ? "Collecting results…" : "Run a test to see whether this server is reachable and working."}
          </p>
        )}
      </Panel>
    </Page>
  );
}
