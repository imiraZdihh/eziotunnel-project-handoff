import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowDown, HardDrive, Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { ComingSoon, InfoTip, Page, Panel } from "@/components/app/page";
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
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TUNNEL_ERRORS } from "@/services/tunnel-state";
import type { LogLevel, Settings, TunnelErrorCode, VpnMode } from "@/services/types";
import { useAppActions, useAppState } from "@/state/app-store";

const SECTIONS = ["general", "connection", "routing", "dns", "privacy", "advanced"] as const;
type Section = (typeof SECTIONS)[number];
const SECTION_LABEL: Record<Section, string> = {
  general: "General",
  connection: "Connection",
  routing: "Routing",
  dns: "DNS",
  privacy: "Privacy",
  advanced: "Advanced",
};

export const Route = createFileRoute("/settings")({
  validateSearch: z.object({ section: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Settings — EzioTunnel" },
      { name: "description", content: "Startup, connection, routing, DNS, privacy and advanced options for EzioTunnel." },
      { property: "og:title", content: "Settings — EzioTunnel" },
      { property: "og:description", content: "Startup, connection, routing, DNS, privacy and advanced options for EzioTunnel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function Row({ label, description, tip, disabled, soon, children, htmlFor }: {
  label: string;
  description?: string;
  tip?: string;
  disabled?: boolean;
  soon?: boolean;
  htmlFor?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 ${disabled ? "opacity-50" : ""}`}>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <label htmlFor={htmlFor} className="text-sm font-medium">{label}</label>
          {tip ? <InfoTip label={`About: ${label}`}>{tip}</InfoTip> : null}
          {soon ? <ComingSoon /> : null}
        </div>
        {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Toggle({ label, description, tip, checked, onChange, disabled }: {
  label: string;
  description?: string;
  tip?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <Row
      label={label}
      htmlFor={id}
      {...(description ? { description } : {})}
      {...(tip ? { tip } : {})}
      {...(disabled ? { disabled } : {})}
    >
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled ?? false} />
    </Row>
  );
}

function NumberSetting({ label, description, tip, value, min, max, unit, onCommit, disabled }: {
  label: string;
  description?: string;
  tip?: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onCommit: (value: number) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const parsed = Math.round(Number(text));
    const next = Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : value;
    setText(String(next));
    if (next !== value) onCommit(next);
  };
  return (
    <Row
      label={label}
      htmlFor={id}
      {...(description ? { description } : {})}
      {...(tip ? { tip } : {})}
      {...(disabled ? { disabled } : {})}
    >
      <div className="flex items-center gap-2">
        <Input
          id={id}
          inputMode="numeric"
          value={text}
          disabled={disabled ?? false}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Enter") commit(); }}
          className="h-8 w-20 text-right font-mono"
        />
        <span className="w-14 text-xs text-muted-foreground">{unit}</span>
      </div>
    </Row>
  );
}

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <Panel>
      {title ? <h2 className="border-b px-4 py-2.5 text-sm font-medium">{title}</h2> : null}
      <div className="divide-y">{children}</div>
    </Panel>
  );
}

function StartupPreview({ settings, profileName }: { settings: Settings; profileName: string | null }) {
  const steps = settings.startWithWindows
    ? [
        "Windows sign-in",
        "EzioTunnel service starts",
        "Wintun adapter is prepared",
        settings.autoConnect ? (profileName ? `Default profile connects (${profileName})` : "Default profile connects — none set") : "Waits for you to connect",
        settings.startMinimized ? "UI remains minimized in the tray" : "Dashboard window opens",
      ]
    : ["Windows sign-in", "EzioTunnel does not start until you open it"];
  return (
    <Panel className="p-4">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-medium">Startup behaviour preview</h2>
        <span className="rounded-sm bg-warning/15 px-1.5 py-0.5 text-[11px] font-medium text-warning">Expected native behavior</span>
      </div>
      <ol className="mt-3 flex flex-col items-start gap-1 text-sm">
        {steps.map((step, i) => (
          <li key={step} className="flex flex-col items-start gap-1">
            <span className="rounded-md border px-2.5 py-1">{step}</span>
            {i < steps.length - 1 ? <ArrowDown aria-hidden="true" className="ml-3 size-3.5 text-muted-foreground" /> : null}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-muted-foreground">The browser prototype cannot run at Windows sign-in or create an adapter; this shows what the native app will do.</p>
    </Panel>
  );
}

function SettingsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { settings, profiles } = useAppState();
  const actions = useAppActions();
  const [confirmKillSwitch, setConfirmKillSwitch] = useState(false);
  const [newRule, setNewRule] = useState("");
  const [dns, setDns] = useState(settings.customDnsServer);
  useEffect(() => setDns(settings.customDnsServer), [settings.customDnsServer]);

  const section: Section = SECTIONS.find((s) => s === search.section) ?? "general";
  const save = (patch: Partial<Settings>) => void actions.updateSettings(patch);
  const defaultProfile = profiles.find((p) => p.isDefault);

  const addRule = () => {
    const rule = newRule.trim();
    if (!rule) return;
    save({ customRoutingRules: [...settings.customRoutingRules, rule.slice(0, 120)] });
    setNewRule("");
  };

  return (
    <Page title="Settings" description="Changes apply immediately and are kept in memory for this prototype.">
      <Tabs
        value={section}
        onValueChange={(value) => void navigate({ to: ".", search: { section: value }, replace: true })}
      >
        <TabsList>
          {SECTIONS.map((s) => <TabsTrigger key={s} value={s}>{SECTION_LABEL[s]}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="general" className="space-y-3">
          <Group title="Startup">
            <Toggle
              label="Start EzioTunnel with Windows"
              description="Launch EzioTunnel automatically when you sign in to Windows."
              checked={settings.startWithWindows}
              onChange={(v) => save(v ? { startWithWindows: true } : { startWithWindows: false, autoConnect: false })}
            />
            <Toggle
              label="Automatically connect VPN"
              description={settings.startWithWindows ? "Connect to the default profile when EzioTunnel starts." : "Turn on Start EzioTunnel with Windows to use this."}
              checked={settings.startWithWindows && settings.autoConnect}
              disabled={!settings.startWithWindows}
              onChange={(v) => save({ autoConnect: v })}
            />
            {settings.startWithWindows && settings.autoConnect ? (
              defaultProfile ? (
                <p className="px-4 py-3 text-sm text-muted-foreground">
                  Auto-connect profile: <span className="font-medium text-foreground">{defaultProfile.name}</span> · {defaultProfile.location}.{" "}
                  <Link to="/settings" search={{ section: "connection" }} className="text-primary underline-offset-2 hover:underline">Change</Link>
                </p>
              ) : (
                <p role="alert" className="flex items-center gap-2 px-4 py-3 text-sm text-warning">
                  <AlertTriangle className="size-4 shrink-0" />
                  No default profile is set, so auto-connect has nothing to connect to.
                  <Link to="/profiles" className="underline underline-offset-2">Open Profiles</Link>
                </p>
              )
            ) : null}
            <Toggle label="Start minimized to system tray" checked={settings.startMinimized} onChange={(v) => save({ startMinimized: v })} />
          </Group>
          <StartupPreview settings={settings} profileName={defaultProfile?.name ?? null} />
          <Group title="Behaviour">
            <Toggle
              label="Connect on untrusted Wi-Fi"
              description="Connect automatically when you join an open or unknown wireless network."
              checked={settings.connectOnUntrustedWifi}
              onChange={(v) => save({ connectOnUntrustedWifi: v })}
            />
            <Toggle
              label="Reconnect automatically"
              description="Restore the tunnel if the connection drops."
              checked={settings.autoReconnect}
              onChange={(v) => save({ autoReconnect: v })}
            />
            <Toggle label="Show notifications" checked={settings.showNotifications} onChange={(v) => save({ showNotifications: v })} />
            <Toggle label="Remember last connected profile" checked={settings.rememberLastProfile} onChange={(v) => save({ rememberLastProfile: v })} />
          </Group>
        </TabsContent>

        <TabsContent value="connection" className="space-y-3">
          <Group>
            <Row label="Default profile" description="Used by auto-connect and the tray Connect action." htmlFor="set-default-profile">
              <Select
                value={defaultProfile?.id ?? ""}
                onValueChange={(id) => void actions.setDefaultProfile(id)}
                disabled={profiles.length === 0}
              >
                <SelectTrigger id="set-default-profile" className="h-8 w-56"><SelectValue placeholder="No profiles" /></SelectTrigger>
                <SelectContent>
                  {profiles.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Row>
            <Row
              label="VPN mode"
              description={settings.vpnMode === "tun" ? "Routes all traffic from this PC through a virtual adapter." : "Only apps that honour the Windows proxy settings use the tunnel."}
              htmlFor="set-vpn-mode"
            >
              <Select value={settings.vpnMode} onValueChange={(v) => save({ vpnMode: v as VpnMode })}>
                <SelectTrigger id="set-vpn-mode" className="h-8 w-56"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="tun">TUN / Full VPN</SelectItem>
                  <SelectItem value="system-proxy">System proxy</SelectItem>
                </SelectContent>
              </Select>
            </Row>
            <NumberSetting label="Connection timeout" value={settings.connectionTimeoutSec} min={3} max={120} unit="seconds" onCommit={(v) => save({ connectionTimeoutSec: v })} />
            <Toggle label="Automatic reconnect" description="Restore the tunnel if the connection drops." checked={settings.autoReconnect} onChange={(v) => save({ autoReconnect: v })} />
            <NumberSetting label="Maximum reconnect attempts" value={settings.maxReconnectAttempts} min={1} max={50} unit="attempts" disabled={!settings.autoReconnect} onCommit={(v) => save({ maxReconnectAttempts: v })} />
            <NumberSetting label="Reconnect delay" value={settings.reconnectDelaySec} min={1} max={300} unit="seconds" disabled={!settings.autoReconnect} onCommit={(v) => save({ reconnectDelaySec: v })} />
            <Toggle
              label="Keep connection alive"
              tip="Sends a small packet at intervals so routers and firewalls do not drop an idle tunnel."
              checked={settings.keepAlive}
              onChange={(v) => save({ keepAlive: v })}
            />
          </Group>
        </TabsContent>

        <TabsContent value="routing" className="space-y-3">
          <Group>
            <Toggle label="Global mode" description="Send all traffic through the tunnel unless a rule below says otherwise." checked={settings.globalMode} onChange={(v) => save({ globalMode: v })} />
            <Toggle
              label="Bypass private networks"
              tip="Addresses in 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16 go directly instead of through the tunnel."
              checked={settings.bypassPrivateNetworks}
              onChange={(v) => save({ bypassPrivateNetworks: v })}
            />
            <Toggle label="Bypass local network" description="Keep printers and shared folders on your network reachable." checked={settings.bypassLocalNetwork} onChange={(v) => save({ bypassLocalNetwork: v })} />
          </Group>
          <Group title="Custom routing rules">
            {settings.customRoutingRules.length === 0 ? (
              <p className="px-4 py-4 text-sm text-muted-foreground">No custom rules. All traffic follows the options above.</p>
            ) : (
              settings.customRoutingRules.map((rule, index) => (
                <div key={`${rule}-${index}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2">
                  <code className="truncate font-mono text-[13px]">{rule}</code>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="w-8 px-0"
                    aria-label={`Remove rule ${rule}`}
                    onClick={() => save({ customRoutingRules: settings.customRoutingRules.filter((_, i) => i !== index) })}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))
            )}
            <form className="flex gap-2 px-4 py-3" onSubmit={(e) => { e.preventDefault(); addRule(); }}>
              <Input
                value={newRule}
                onChange={(e) => setNewRule(e.target.value)}
                placeholder="domain:example.com → direct"
                aria-label="New routing rule"
                className="h-8 font-mono text-[13px]"
                maxLength={120}
              />
              <Button type="submit" size="sm" variant="outline" disabled={!newRule.trim()}><Plus /> Add rule</Button>
            </form>
          </Group>
          <Group>
            <Row label="Split tunneling" description="Choose which destinations use the tunnel." soon disabled />
            <Row label="Application bypass" description="Let selected apps connect outside the tunnel." soon disabled />
          </Group>
        </TabsContent>

        <TabsContent value="dns" className="space-y-3">
          <Group>
            <Toggle label="Use VPN DNS" description="Resolve names through the tunnel while connected." checked={settings.useVpnDns} onChange={(v) => save({ useVpnDns: v })} />
            <Row label="Custom DNS server" description="Leave empty to use the server's resolver." htmlFor="set-dns" disabled={!settings.useVpnDns}>
              <Input
                id="set-dns"
                value={dns}
                disabled={!settings.useVpnDns}
                onChange={(e) => setDns(e.target.value)}
                onBlur={() => { if (dns.trim() !== settings.customDnsServer) save({ customDnsServer: dns.trim().slice(0, 253) }); }}
                placeholder="1.1.1.1"
                className="h-8 w-56 font-mono"
              />
            </Row>
            <Toggle
              label="Prevent DNS leaks"
              tip="Blocks DNS requests that would leave through your normal network adapter instead of the tunnel."
              checked={settings.preventDnsLeaks}
              onChange={(v) => save({ preventDnsLeaks: v })}
            />
          </Group>
        </TabsContent>

        <TabsContent value="privacy" className="space-y-3">
          <div className="flex items-start gap-3 rounded-xl border glass px-4 py-3 text-sm">
            <HardDrive className="mt-0.5 size-4 shrink-0 text-primary" />
            <p className="text-muted-foreground">
              <span className="text-foreground">Profiles are stored locally.</span> They will be encrypted by the native Windows service once it exists. This prototype uses mock persistence only: everything is held in memory and nothing is sent to a server.
            </p>
          </div>
          <Group>
            <Toggle
              label="Kill switch"
              description="Block all internet traffic if the tunnel drops unexpectedly."
              checked={settings.killSwitch}
              onChange={(v) => (v ? save({ killSwitch: true }) : setConfirmKillSwitch(true))}
            />
            <Toggle label="Block LAN traffic while connected" description="Stop other devices on your network from reaching this PC." checked={settings.blockLanWhileConnected} onChange={(v) => save({ blockLanWhileConnected: v })} />
            <Toggle label="Clear clipboard after import" description="Remove the VLESS link from the clipboard once a profile is imported." checked={settings.clearClipboardAfterImport} onChange={(v) => save({ clearClipboardAfterImport: v })} />
            <Toggle label="Store profiles locally only" description="Profiles never leave this device. There are no accounts and no cloud sync." checked={settings.storeProfilesLocallyOnly} disabled onChange={() => undefined} />
            <Toggle label="Anonymous diagnostics" description="Off by default. EzioTunnel sends no analytics or telemetry unless you turn this on." checked={settings.anonymousDiagnostics} onChange={(v) => save({ anonymousDiagnostics: v })} />
          </Group>
        </TabsContent>

        <TabsContent value="advanced" className="space-y-3">
          <Group>
            <Row label="Log level" tip="Debug records every step of a connection. Use it only while troubleshooting." htmlFor="set-log-level">
              <Select value={settings.logLevel} onValueChange={(v) => save({ logLevel: v as LogLevel })}>
                <SelectTrigger id="set-log-level" className="h-8 w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="debug">Debug</SelectItem>
                  <SelectItem value="info">Info</SelectItem>
                  <SelectItem value="warn">Warning</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                </SelectContent>
              </Select>
            </Row>
            <NumberSetting
              label="Local SOCKS port"
              tip="The port on this PC that apps use in System proxy mode. Change it only if another program already uses it."
              value={settings.localSocksPort}
              min={1024}
              max={65535}
              unit="port"
              onCommit={(v) => save({ localSocksPort: v })}
            />
            <Toggle
              label="Multiplexing (Mux)"
              tip="Carries several streams over one connection. Not compatible with the xtls-rprx-vision flow."
              checked={settings.enableMux}
              onChange={(v) => save({ enableMux: v })}
            />
            <Toggle
              label="Traffic sniffing"
              tip="Reads the destination domain from the first packet so routing rules by domain work."
              checked={settings.trafficSniffing}
              onChange={(v) => save({ trafficSniffing: v })}
            />
            <Toggle
              label="Allow insecure TLS"
              tip="Skips certificate verification. This exposes you to interception; leave it off unless you are testing your own server."
              checked={settings.allowInsecureTls}
              onChange={(v) => save({ allowInsecureTls: v })}
            />
            <Row label="Xray-core location" description="Managed by the native Windows service." soon disabled />
            <Row
              label="Simulate a service error"
              description="Prototype only. Makes the next connections fail at the matching step so error screens can be reviewed."
              htmlFor="set-sim-failure"
            >
              <Select value={settings.simulatedFailure} onValueChange={(v) => save({ simulatedFailure: v as TunnelErrorCode | "none" })}>
                <SelectTrigger id="set-sim-failure" className="h-8 w-56"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No error</SelectItem>
                  {(Object.keys(TUNNEL_ERRORS) as TunnelErrorCode[]).map((code) => (
                    <SelectItem key={code} value={code}>{TUNNEL_ERRORS[code].title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Row>
          </Group>
          <Button variant="outline" onClick={() => void actions.resetSettings().then(() => toast.success("Settings restored to defaults"))}>
            Restore default settings
          </Button>
        </TabsContent>
      </Tabs>

      <AlertDialog open={confirmKillSwitch} onOpenChange={setConfirmKillSwitch}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Turn off the kill switch?</AlertDialogTitle>
            <AlertDialogDescription>
              If the tunnel drops, your traffic will go out over your normal connection and your real IP address will be visible until EzioTunnel reconnects.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it on</AlertDialogCancel>
            <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={() => save({ killSwitch: false })}>
              Turn off
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Page>
  );
}
