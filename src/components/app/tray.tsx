import { isBusy, isOnline } from "@/services/tunnel-state";
import { useNavigate } from "@tanstack/react-router";
import { LayoutDashboard, PauseCircle, PlayCircle, Power, PowerOff, RefreshCw, User, X } from "lucide-react";
import type { ComponentType } from "react";
import { toast } from "sonner";

import { useActiveProfile, useAppActions, useAppState } from "@/state/app-store";

export interface TrayItem {
  key: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  disabled: boolean;
  /** Informational row, not an action. */
  info?: true;
  separatorBefore?: true;
  run(): void;
}

/** The tray context menu the native app is expected to expose, wired to the mock service. */
export function useTrayItems(): TrayItem[] {
  const { connection, autoConnectPaused, selectedProfileId } = useAppState();
  const actions = useAppActions();
  const profile = useActiveProfile();
  const navigate = useNavigate();
  const busy = isBusy(connection.status);
  const online = isOnline(connection.status) || connection.status === "disconnecting";

  return [
    { key: "connect", label: "Connect", icon: Power, disabled: online || !selectedProfileId, run: () => void actions.connect() },
    { key: "disconnect", label: "Disconnect", icon: PowerOff, disabled: connection.status === "disconnected", run: () => void actions.disconnect() },
    { key: "reconnect", label: "Reconnect", icon: RefreshCw, disabled: busy || !profile, run: () => void actions.reconnect() },
    { key: "profile", label: `Current profile: ${profile?.name ?? "None"}`, icon: User, disabled: true, info: true, separatorBefore: true, run: () => {} },
    {
      key: "open",
      label: "Open dashboard",
      icon: LayoutDashboard,
      disabled: false,
      separatorBefore: true,
      run: () => {
        actions.setWindow("open");
        void navigate({ to: "/" });
      },
    },
    {
      key: "pause",
      label: autoConnectPaused ? "Resume auto-connect" : "Pause auto-connect",
      icon: autoConnectPaused ? PlayCircle : PauseCircle,
      disabled: false,
      run: () => {
        actions.toggleAutoConnectPaused();
        toast(autoConnectPaused ? "Auto-connect resumed" : "Auto-connect paused until you resume it");
      },
    },
    {
      key: "exit",
      label: "Exit EzioTunnel",
      icon: X,
      disabled: false,
      separatorBefore: true,
      run: () => {
        void actions.disconnect();
        actions.setWindow("exited");
      },
    },
  ];
}
