import { createFileRoute } from "@tanstack/react-router";
import { Copy, Download, FileText, Search } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { EmptyState, Page, Panel } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { downloadBlob } from "@/lib/download";
import { formatLogDateTime, formatLogTime } from "@/lib/format";
import type { LogEntry, LogLevel } from "@/services/types";
import { redactSensitive } from "@/services/vless";
import { useAppState } from "@/state/app-store";

export const Route = createFileRoute("/logs")({
  validateSearch: z.object({ q: z.string().optional(), level: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Logs — EzioTunnel" },
      { name: "description", content: "Searchable technical log for EzioTunnel with secrets redacted." },
      { property: "og:title", content: "Logs — EzioTunnel" },
      { property: "og:description", content: "Searchable technical log for EzioTunnel with secrets redacted." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LogsPage,
});

const LEVELS: LogLevel[] = ["debug", "info", "warn", "error"];
const LEVEL_CLASS: Record<LogLevel, string> = {
  debug: "text-muted-foreground",
  info: "text-primary",
  warn: "text-warning",
  error: "text-destructive",
};

const toText = (entries: LogEntry[]) =>
  entries
    .map((e) => `${formatLogDateTime(e.timestamp)}Z ${e.level.toUpperCase().padEnd(5)} [${e.component}] ${redactSensitive(e.message)}`)
    .join("\n");

function LogsPage() {
  const { ready, logs, settings, connection, profiles } = useAppState();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const query = search.q ?? "";
  const level = LEVELS.find((l) => l === search.level) ?? "all";

  const needle = query.trim().toLowerCase();
  const visible = logs
    .filter((e) => level === "all" || e.level === level)
    .filter((e) => !needle || e.message.toLowerCase().includes(needle) || e.component.toLowerCase().includes(needle))
    .slice()
    .reverse();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toText(visible.slice().reverse()));
      toast.success(`Copied ${visible.length} log line${visible.length === 1 ? "" : "s"}`);
    } catch {
      toast.error("Clipboard access was blocked. Use Export diagnostics instead.");
    }
  };

  const exportDiagnostics = () => {
    const report = [
      "EzioTunnel diagnostics (prototype, mock service adapter)",
      `Generated: ${new Date().toISOString()}`,
      `Connection status: ${connection.status}`,
      `Profiles: ${profiles.length} (names, addresses and credentials are not included)`,
      `VPN mode: ${settings.vpnMode}`,
      `Kill switch: ${settings.killSwitch ? "on" : "off"}`,
      `DNS leak protection: ${settings.preventDnsLeaks ? "on" : "off"}`,
      "",
      "--- Log ---",
      toText(logs),
      "",
    ].join("\n");
    downloadBlob(new Blob([report], { type: "text/plain;charset=utf-8" }), "eziotunnel-diagnostics.txt");
    toast.success("Diagnostics file saved");
  };

  return (
    <Page
      title="Logs"
      description="Times are in UTC. User IDs, keys and VLESS links are never written to the log."
      actions={
        <>
          <Button variant="outline" onClick={() => void copy()} disabled={visible.length === 0}><Copy /> Copy logs</Button>
          <Button variant="outline" onClick={exportDiagnostics} disabled={!ready}><Download /> Export diagnostics</Button>
        </>
      }
    >
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) =>
              void navigate({
                to: ".",
                search: (prev) => ({ ...prev, q: e.target.value || undefined }),
                replace: true,
              })
            }
            placeholder="Search messages and components"
            aria-label="Search logs"
            className="h-9 pl-8"
          />
        </div>
        <Select
          value={level}
          onValueChange={(value) =>
            void navigate({
              to: ".",
              search: (prev) => ({ ...prev, level: value === "all" ? undefined : value }),
              replace: true,
            })
          }
        >
          <SelectTrigger className="h-9 w-40" aria-label="Filter by level"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All levels</SelectItem>
            <SelectItem value="debug">Debug</SelectItem>
            <SelectItem value="info">Info</SelectItem>
            <SelectItem value="warn">Warning</SelectItem>
            <SelectItem value="error">Error</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {!ready ? (
        <Skeleton className="h-72 rounded-lg" />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<FileText />}
          title={logs.length === 0 ? "No log entries yet" : "No matching entries"}
          description={logs.length === 0 ? "Activity will appear here as you use EzioTunnel." : "Try a different search term or level."}
        />
      ) : (
        <Panel className="overflow-hidden">
          <table className="w-full table-fixed border-collapse font-mono text-[13px]">
            <thead className="border-b bg-muted/50 text-left font-sans text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="w-32 px-3 py-2 font-medium">Timestamp</th>
                <th scope="col" className="w-20 px-3 py-2 font-medium">Level</th>
                <th scope="col" className="w-28 px-3 py-2 font-medium">Component</th>
                <th scope="col" className="px-3 py-2 font-medium">Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {visible.map((entry) => (
                <tr key={entry.id} className="align-top hover:bg-muted/40">
                  <td className="px-3 py-1.5 whitespace-nowrap text-muted-foreground tabular-nums" title={`${formatLogDateTime(entry.timestamp)} UTC`}>
                    {formatLogTime(entry.timestamp)}
                  </td>
                  <td className={`px-3 py-1.5 uppercase ${LEVEL_CLASS[entry.level]}`}>{entry.level}</td>
                  <td className="truncate px-3 py-1.5 text-muted-foreground">{entry.component}</td>
                  <td className="px-3 py-1.5 break-words">{entry.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
      {ready ? (
        <p className="text-xs text-muted-foreground">Showing {visible.length} of {logs.length} entries, newest first.</p>
      ) : null}
    </Page>
  );
}
