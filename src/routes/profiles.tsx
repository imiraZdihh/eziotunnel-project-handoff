import { isOnline } from "@/services/tunnel-state";
import { createFileRoute } from "@tanstack/react-router";
import { ClipboardPaste, Copy, Gauge, Loader2, MoreHorizontal, Pencil, Plus, Power, PowerOff, Server, Star, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ImportDialog } from "@/components/app/import-dialog";
import { EmptyState, Page, Panel } from "@/components/app/page";
import { ProfileFormDialog } from "@/components/app/profile-form-dialog";
import { StatusDot } from "@/components/app/status";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/format";
import type { ConnectionStatus, Profile } from "@/services/types";
import { useAppActions, useAppState } from "@/state/app-store";

export const Route = createFileRoute("/profiles")({
  head: () => ({
    meta: [
      { title: "Profiles — EzioTunnel" },
      { name: "description", content: "Manage VLESS server profiles: import, edit, test and choose a default." },
      { property: "og:title", content: "Profiles — EzioTunnel" },
      { property: "og:description", content: "Manage VLESS server profiles: import, edit, test and choose a default." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilesPage,
});

const CARD_STATUS: Record<ConnectionStatus, string> = {
  connected: "Connected",
  preparing_adapter: "Connecting",
  starting_core: "Connecting",
  configuring_routes: "Connecting",
  testing_connection: "Connecting",
  reconnecting: "Reconnecting",
  disconnecting: "Disconnecting",
  error: "Failed",
  disconnected: "Not connected",
};

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className={`truncate text-sm ${mono ? "font-mono text-[13px]" : ""}`} title={value}>{value}</dd>
    </div>
  );
}

function ProfilesPage() {
  const { ready, profiles, connection } = useAppState();
  const actions = useAppActions();
  const [importOpen, setImportOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [deleting, setDeleting] = useState<Profile | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  // Relative times depend on the clock, so they render only after mount.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const statusOf = (p: Profile): ConnectionStatus => (connection.activeProfileId === p.id ? connection.status : "disconnected");

  const testLatency = async (p: Profile) => {
    setTesting(p.id);
    const latency = await actions.measureLatency(p.id);
    setTesting(null);
    if (latency === null) toast.error(`${p.name} did not respond`);
    else toast.success(`${p.name}: ${latency} ms`);
  };

  return (
    <Page
      title="Profiles"
      description="VLESS servers saved on this device."
      actions={
        <>
          <Button variant="outline" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> Add profile</Button>
          <Button onClick={() => setImportOpen(true)}><ClipboardPaste /> Import from clipboard</Button>
        </>
      }
    >
      {!ready ? (
        <div className="grid gap-3 xl:grid-cols-2">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40 rounded-lg" />)}
        </div>
      ) : profiles.length === 0 ? (
        <EmptyState
          icon={<Server />}
          title="No profiles yet"
          description="Import a VLESS link from your clipboard, or add a server by hand."
          action={<Button onClick={() => setImportOpen(true)}><ClipboardPaste /> Import from clipboard</Button>}
        />
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {profiles.map((p) => {
            const status = statusOf(p);
            const active = isOnline(status);
            return (
              <li key={p.id}>
                <Panel className={`flex h-full flex-col gap-3 p-4 ${active ? "border-primary/50" : ""}`}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="truncate font-medium">{p.name}</h2>
                        {p.isDefault ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-primary/15 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                            <Star className="size-3" /> Default
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                        <StatusDot status={status} /> {CARD_STATUS[status]} · {p.location}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-sm border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                      VLESS · {p.security === "none" ? "no TLS" : p.security.toUpperCase()} · {p.transport}
                    </span>
                  </div>

                  <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)] gap-3">
                    <Meta label="Server" value={p.address} mono />
                    <Meta label="Port" value={String(p.port)} mono />
                    <Meta label="Latency" value={p.lastLatencyMs === null ? "Not tested" : `${p.lastLatencyMs} ms`} mono />
                    <Meta label="Last used" value={now === null ? "…" : formatRelative(p.lastUsedAt, now)} />
                  </dl>

                  <div className="mt-auto flex items-center gap-2">
                    {active ? (
                      <Button size="sm" variant="secondary" onClick={() => void actions.disconnect()}><PowerOff /> Disconnect</Button>
                    ) : (
                      <Button size="sm" onClick={() => void actions.connect(p.id)}><Power /> Connect</Button>
                    )}
                    <Button size="sm" variant="outline" disabled={testing === p.id} onClick={() => void testLatency(p)}>
                      {testing === p.id ? <Loader2 className="animate-spin" /> : <Gauge />} Test latency
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => { setEditing(p); setFormOpen(true); }}><Pencil /> Edit</Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="ghost" className="ml-auto w-8 px-0" aria-label={`More actions for ${p.name}`}><MoreHorizontal /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem disabled={p.isDefault} onSelect={() => void actions.setDefaultProfile(p.id).then(() => toast.success(`${p.name} is now the default`))}>
                          <Star /> Set as default
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => void actions.duplicateProfile(p.id).then(() => toast.success("Profile duplicated"))}>
                          <Copy /> Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleting(p)}>
                          <Trash2 /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </Panel>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-muted-foreground">
        Profiles will be stored locally and encrypted by the native Windows service. In this prototype they live in memory and reset when the page reloads.
      </p>

      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <ProfileFormDialog open={formOpen} onOpenChange={setFormOpen} profile={editing} />

      <AlertDialog open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The profile and its saved credentials will be removed from this device.
              {deleting && connection.activeProfileId === deleting.id && connection.status !== "disconnected"
                ? " You are using this profile now, so the connection will be stopped."
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: "destructive" })}
              onClick={() => {
                const target = deleting;
                if (target) void actions.deleteProfile(target.id).then(() => toast.success(`Deleted “${target.name}”`));
              }}
            >
              Delete profile
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Page>
  );
}
