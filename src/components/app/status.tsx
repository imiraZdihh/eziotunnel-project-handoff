import { cn } from "@/lib/utils";
import { STATUS_MESSAGE } from "@/services/tunnel-state";
import type { ConnectionStatus } from "@/services/types";

const busy = (label: string) => ({ label, dot: "bg-warning", text: "text-warning", pulse: true });

export const STATUS_META: Record<ConnectionStatus, { label: string; dot: string; text: string; pulse: boolean }> = {
  connected: { label: STATUS_MESSAGE.connected, dot: "bg-success", text: "text-success", pulse: false },
  disconnected: { label: STATUS_MESSAGE.disconnected, dot: "bg-idle", text: "text-muted-foreground", pulse: false },
  preparing_adapter: busy(STATUS_MESSAGE.preparing_adapter),
  starting_core: busy(STATUS_MESSAGE.starting_core),
  configuring_routes: busy(STATUS_MESSAGE.configuring_routes),
  testing_connection: busy(STATUS_MESSAGE.testing_connection),
  reconnecting: busy(STATUS_MESSAGE.reconnecting),
  disconnecting: busy(STATUS_MESSAGE.disconnecting),
  error: { label: STATUS_MESSAGE.error, dot: "bg-destructive", text: "text-destructive", pulse: false },
};

export function StatusDot({ status, className }: { status: ConnectionStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2 shrink-0 rounded-full", meta.dot, meta.pulse && "animate-pulse", className)}
    />
  );
}

export function StatusLabel({ status, className }: { status: ConnectionStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span className={cn("inline-flex items-center gap-2 font-medium", meta.text, className)} role="status">
      <StatusDot status={status} />
      {meta.label}
    </span>
  );
}
