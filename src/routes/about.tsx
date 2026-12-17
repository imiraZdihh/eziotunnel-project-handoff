import { createFileRoute } from "@tanstack/react-router";

import { Logo } from "@/components/app/logo";
import { Page, Panel } from "@/components/app/page";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — EzioTunnel" },
      { name: "description", content: "What the EzioTunnel prototype is, how it is put together and how the tray menu behaves." },
      { property: "og:title", content: "About — EzioTunnel" },
      { property: "og:description", content: "What the EzioTunnel prototype is, how it is put together and how the tray menu behaves." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

const TRAY_MENU: Array<[string, string]> = [
  ["Connect", "Connects to the selected profile. Unavailable while connected."],
  ["Disconnect", "Stops the tunnel. Unavailable while disconnected."],
  ["Reconnect", "Drops and re-establishes the tunnel with the same profile."],
  ["Current profile", "Read-only line showing the profile in use."],
  ["Open dashboard", "Brings the main window back and shows the dashboard."],
  ["Pause auto-connect", "Stops automatic connections until resumed."],
  ["Exit EzioTunnel", "Disconnects, removes the tray icon and quits."],
];

const ADAPTER = [
  "getStatus()", "connect(profileId)", "disconnect()", "reconnect()", "importProfile(vlessUrl)",
  "testConnection(profileId)", "getProfiles()", "saveProfile(profile)", "deleteProfile(profileId)",
  "getSettings()", "saveSettings(settings)", "getStats()", "getAdapterStatus()", "subscribeToEvents(callback)",
];

function AboutPage() {
  return (
    <Page title="About">
      <Panel className="flex items-center gap-4 p-4">
        <Logo className="size-12" />
        <div>
          <p className="text-base font-semibold">EzioTunnel</p>
          <p className="font-mono text-xs text-muted-foreground">0.1.0-prototype · mock service adapter</p>
          <p className="mt-1 text-sm text-muted-foreground">A lightweight Windows client for VLESS over TLS servers.</p>
        </div>
      </Panel>

      <Panel className="space-y-2 p-4 text-sm">
        <h2 className="font-medium">This is an interface prototype</h2>
        <p className="text-muted-foreground">
          Nothing here opens a tunnel. Connection states, speeds and test results are simulated, and this browser is not connected to a VPN. The interface is ready for a native Windows named-pipe service controlling Wintun and sing-box or Xray-core.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li>No accounts, no cloud sync, no analytics or telemetry.</li>
          <li>VLESS links are parsed on this device and never sent to a server.</li>
          <li>Profiles and settings are held in memory and reset when the page reloads.</li>
        </ul>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel>
          <h2 className="border-b px-4 py-2.5 text-sm font-medium">Tray menu</h2>
          <dl className="divide-y">
            {TRAY_MENU.map(([name, text]) => (
              <div key={name} className="grid grid-cols-[9.5rem_minmax(0,1fr)] gap-3 px-4 py-2 text-sm">
                <dt className="font-medium">{name}</dt>
                <dd className="text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
          <p className="border-t px-4 py-3 text-xs text-muted-foreground">
            Closing or minimizing the main window hides it to the tray and leaves the connection running. Only Exit EzioTunnel stops it. Try it with the window buttons, or open the tray menu at the bottom of the sidebar.
          </p>
        </Panel>

        <Panel>
          <h2 className="border-b px-4 py-2.5 text-sm font-medium">Service adapter</h2>
          <p className="px-4 pt-3 text-sm text-muted-foreground">
            The interface talks to the backend only through these calls, plus a status event stream. Replacing the mock with a Windows named-pipe client needs no screen changes.
          </p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 p-4 font-mono text-[13px]">
            {ADAPTER.map((fn) => <li key={fn} className="truncate">{fn}</li>)}
          </ul>
        </Panel>
      </div>
    </Page>
  );
}
