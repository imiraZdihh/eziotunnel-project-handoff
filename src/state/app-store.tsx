import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { DEFAULT_SETTINGS, IDLE_CONNECTION } from "@/services/mock-data";
import { createTunnelServiceAdapter } from "@/services";
import type {
  ConnectionSnapshot,
  LogEntry,
  Profile,
  ProfileDraft,
  Settings,
  TunnelService,
} from "@/services/types";

export interface AppState {
  /** False until the first load from the service finishes. */
  ready: boolean;
  connection: ConnectionSnapshot;
  profiles: Profile[];
  /** Profile picked on the dashboard; used for the next Connect. */
  selectedProfileId: string | null;
  settings: Settings;
  logs: LogEntry[];
  /** Simulated window state: hidden to the tray, or fully exited. */
  window: "open" | "tray" | "exited";
  autoConnectPaused: boolean;
}

export interface AppActions {
  connect(profileId?: string): Promise<ConnectionSnapshot | null>;
  disconnect(): Promise<void>;
  reconnect(): Promise<void>;
  selectProfile(profileId: string): void;
  importProfile(vlessUrl: string): Promise<Profile>;
  saveProfile(profile: Profile | ProfileDraft): Promise<Profile>;
  duplicateProfile(profileId: string): Promise<void>;
  deleteProfile(profileId: string): Promise<void>;
  setDefaultProfile(profileId: string): Promise<void>;
  measureLatency(profileId: string): Promise<number | null>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  resetSettings(): Promise<void>;
  setWindow(window: AppState["window"]): void;
  toggleAutoConnectPaused(): void;
}

interface Store {
  state: AppState;
  actions: AppActions;
  service: TunnelService;
}

const StoreContext = createContext<Store | null>(null);

const INITIAL_STATE: AppState = {
  ready: false,
  connection: IDLE_CONNECTION,
  profiles: [],
  selectedProfileId: null,
  settings: DEFAULT_SETTINGS,
  logs: [],
  window: "open",
  autoConnectPaused: false,
};

export function AppStoreProvider({ children }: { children: ReactNode }) {
  // The implementation is chosen in src/services/index.ts (mock today, named pipe later).
  const [service] = useState<TunnelService>(() => createTunnelServiceAdapter());
  const [state, setState] = useState<AppState>(INITIAL_STATE);
  // Lets the stable actions below read the latest state without being re-created every tick.
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    let cancelled = false;
    const unsubscribe = service.subscribeToEvents((event) => {
      setState((prev) => {
        if (event.type === "connection") return { ...prev, connection: event.snapshot };
        if (event.type === "log") return { ...prev, logs: [...prev.logs, event.entry].slice(-500) };
        const stillSelected = event.profiles.some((p) => p.id === prev.selectedProfileId);
        const fallback = event.profiles.find((p) => p.isDefault) ?? event.profiles[0];
        return {
          ...prev,
          profiles: event.profiles,
          selectedProfileId: stillSelected ? prev.selectedProfileId : (fallback?.id ?? null),
        };
      });
    });
    void Promise.all([
      service.getProfiles(),
      service.getSettings(),
      service.getStatus(),
      service.getLogs(),
    ]).then(([profiles, settings, connection, logs]) => {
      if (cancelled) return;
      setState((prev) => ({
        ...prev,
        ready: true,
        profiles,
        settings,
        connection,
        logs,
        selectedProfileId:
          prev.selectedProfileId ?? (profiles.find((p) => p.isDefault) ?? profiles[0])?.id ?? null,
      }));
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [service]);

  const actions = useMemo<AppActions>(() => {
    const read = () => stateRef.current;

    return {
      async connect(profileId) {
        const current = read();
        const id = profileId ?? current.selectedProfileId;
        if (!id) return null;
        setState((prev) => ({ ...prev, selectedProfileId: id }));
        return service.connect(id);
      },
      async disconnect() {
        await service.disconnect();
      },
      async reconnect() {
        const current = read();
        if (current.connection.activeProfileId) await service.reconnect();
        else if (current.selectedProfileId) await service.connect(current.selectedProfileId);
      },
      selectProfile(profileId) {
        setState((prev) => ({ ...prev, selectedProfileId: profileId }));
      },
      importProfile(vlessUrl) {
        return service.importProfile(vlessUrl);
      },
      saveProfile(profile) {
        return service.saveProfile(profile);
      },
      async duplicateProfile(profileId) {
        const current = read();
        const source = current.profiles.find((p) => p.id === profileId);
        if (!source) return;
        const { id: _id, lastLatencyMs: _l, lastUsedAt: _u, isDefault: _d, ...draft } = source;
        await service.saveProfile({ ...draft, name: `${source.name} (copy)` });
      },
      async deleteProfile(profileId) {
        await service.deleteProfile(profileId);
      },
      async setDefaultProfile(profileId) {
        await service.setDefaultProfile(profileId);
      },
      measureLatency(profileId) {
        return service.measureLatency(profileId);
      },
      async updateSettings(patch) {
        const current = read();
        const saved = await service.saveSettings({ ...current.settings, ...patch });
        setState((prev) => ({ ...prev, settings: saved }));
      },
      async resetSettings() {
        const saved = await service.saveSettings({ ...DEFAULT_SETTINGS });
        setState((prev) => ({ ...prev, settings: saved }));
      },
      setWindow(window) {
        setState((prev) => ({ ...prev, window }));
      },
      toggleAutoConnectPaused() {
        setState((prev) => ({ ...prev, autoConnectPaused: !prev.autoConnectPaused }));
      },
    };
  }, [service]);

  const store = useMemo(() => ({ state, actions, service }), [state, actions, service]);
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useAppState must be used inside AppStoreProvider");
  return store;
}

export const useAppState = () => useStore().state;
export const useAppActions = () => useStore().actions;
export const useTunnelService = () => useStore().service;

export function useActiveProfile(): Profile | null {
  const { profiles, connection, selectedProfileId } = useAppState();
  const id = connection.activeProfileId ?? selectedProfileId;
  return profiles.find((p) => p.id === id) ?? null;
}
