import { Link } from "@tanstack/react-router";
import { Activity, FileText, Info, LayoutDashboard, Minus, Server, Settings, Square, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import backdropPoster from "@/assets/liquid_chrome_poster.jpg.asset.json";
import backdropVideo from "@/assets/liquid_chrome_loop.mp4.asset.json";
import { Logo } from "@/components/app/logo";
import { STATUS_META, StatusDot } from "@/components/app/status";
import { useTrayItems } from "@/components/app/tray";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useActiveProfile, useAppActions, useAppState } from "@/state/app-store";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/profiles", label: "Profiles", icon: Server },
  { to: "/test", label: "Connection test", icon: Activity },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/logs", label: "Logs", icon: FileText },
  { to: "/about", label: "About", icon: Info },
] as const;

const windowButton =
  "inline-flex h-9 w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:bg-accent [&_svg]:size-3.5";

function TitleBar() {
  const actions = useAppActions();
  return (
    <div className="flex h-9 shrink-0 items-center justify-between border-b glass pl-3 select-none">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Logo className="size-4" />
        <span className="font-medium text-foreground">EzioTunnel</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0} className="rounded-sm border px-1.5 py-px text-[11px] focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring">
              Prototype
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-64 border glass-overlay text-popover-foreground">
            Connections here are simulated. This browser is not connected to a VPN and no traffic is routed.
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="flex">
        <button
          type="button"
          className={windowButton}
          aria-label="Minimize"
          onClick={() => {
            actions.setWindow("tray");
            toast("Window minimized");
          }}
        >
          <Minus />
        </button>
        <button
          type="button"
          className={windowButton}
          aria-label="Maximize"
          onClick={() => toast("The window already fills the screen in this prototype")}
        >
          <Square />
        </button>
        <button
          type="button"
          className={`${windowButton} hover:bg-destructive hover:text-destructive-foreground focus-visible:bg-destructive focus-visible:text-destructive-foreground`}
          aria-label="Close"
          onClick={() => {
            actions.setWindow("tray");
            toast("EzioTunnel is still running in the tray", {
              description: "Closing the window does not stop the connection.",
            });
          }}
        >
          <X />
        </button>
      </div>
    </div>
  );
}

function TrayChip() {
  const { connection } = useAppState();
  const items = useTrayItems();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Tray menu"
          className="flex w-full items-center justify-center gap-2 rounded-md border glass-control px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring lg:justify-start"
        >
          <StatusDot status={connection.status} />
          <span className="hidden truncate lg:inline">Tray · {STATUS_META[connection.status].label}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-56">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">System tray menu</DropdownMenuLabel>
        {items.map((item) => (
          <div key={item.key}>
            {item.separatorBefore ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem disabled={item.disabled} onSelect={item.run} className={item.info ? "opacity-100!" : undefined}>
              <item.icon className="size-4" />
              <span className="truncate">{item.label}</span>
            </DropdownMenuItem>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Sidebar() {
  return (
    <nav aria-label="Main" className="flex w-14 shrink-0 flex-col border-r glass p-2 lg:w-52">
      <ul className="flex flex-1 flex-col gap-0.5">
        {NAV.map((item) => (
          <li key={item.to}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  to={item.to}
                  activeOptions={{ exact: true }}
                  aria-label={item.label}
                  className="flex h-9 items-center justify-center gap-2.5 rounded-md px-2.5 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent/60 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-sidebar-ring lg:justify-start"
                  activeProps={{ className: "border glass-control text-sidebar-accent-foreground font-medium [&_svg]:text-primary" }}
                >
                  <item.icon className="size-4 shrink-0" />
                  <span className="hidden truncate lg:inline">{item.label}</span>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right" className="border glass-overlay text-popover-foreground lg:hidden">
                {item.label}
              </TooltipContent>
            </Tooltip>
          </li>
        ))}
      </ul>
      <TrayChip />
    </nav>
  );
}

/** Decorative animated backdrop behind the window content; a still frame when the user prefers reduced motion. */
function Backdrop() {
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    setAnimate(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <img
        src={backdropPoster.url}
        alt=""
        width={1600}
        height={900}
        fetchPriority="high"
        className="absolute inset-0 size-full object-cover"
      />
      {animate ? (
        <video
          data-testid="backdrop-video"
          src={backdropVideo.url}
          poster={backdropPoster.url}
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
      <div className="absolute inset-0 bg-background/60" />
    </div>
  );
}

/** Stand-in for the Windows desktop while the window is hidden: shows the tray icon and its menu. */
function TrayView() {
  const { connection, window: windowState } = useAppState();
  const actions = useAppActions();
  const profile = useActiveProfile();
  const items = useTrayItems();

  if (windowState === "exited") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-titlebar p-6 text-center">
        <Logo className="size-10" />
        <h1 className="text-lg font-semibold">EzioTunnel has exited</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          The connection was stopped and the tray icon removed. This is a simulation of quitting the app.
        </p>
        <Button onClick={() => actions.setWindow("open")}>Launch EzioTunnel</Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-titlebar">
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <Logo className="size-10" />
        <h1 className="text-lg font-semibold">EzioTunnel is running in the tray</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          The window is hidden, the connection state is unchanged. Use the tray menu to control it or reopen the dashboard.
        </p>
      </div>
      <div className="flex justify-end p-4">
        <div className="w-64 rounded-xl border glass-overlay p-1" role="menu" aria-label="System tray menu">
          <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground">
            <StatusDot status={connection.status} />
            <span className="truncate">
              {STATUS_META[connection.status].label}
              {profile && connection.status !== "disconnected" ? ` · ${profile.name}` : ""}
            </span>
          </div>
          {items.map((item) => (
            <div key={item.key}>
              {item.separatorBefore ? <div className="my-1 h-px bg-border" /> : null}
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={item.run}
                className={`flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:outline-hidden focus-visible:bg-accent disabled:pointer-events-none ${item.info ? "text-muted-foreground" : "disabled:opacity-50"}`}
              >
                <item.icon className="size-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { window: windowState } = useAppState();
  if (windowState !== "open") return <TrayView />;
  return (
    <div className="relative isolate flex h-screen min-h-0 flex-col bg-background">
      <Backdrop />
      <TitleBar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
