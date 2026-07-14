import {
  Bell,
  BellOff,
  BusFront,
  ChevronLeft,
  CircleUserRound,
  Cog,
  LocateFixed,
  LogOut,
  MapPin,
  Route,
  Server,
  Settings,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AccountUser } from "../auth";
import LiveMap, { type Server as MapServer } from "../LiveMap";
import { getFallbackOrderedStopsForRoute, normalizeStopNameKey } from "../map/routeStopOrdering";
import { stopsWorld } from "../map/stops";
import {
  endShift,
  getShiftDispatch,
  getShiftDispatchEvents,
  setShiftDispatchBanner,
  ShiftApiError,
  type ShiftBusPresence,
  type ShiftDispatchEvent,
  type ShiftDispatchState,
  type ShiftPlayerPresence,
} from "../shifts";
import "maplibre-gl/dist/maplibre-gl.css";
import "../dashboardLayout.css";
import "./MapShell.css";
import "./PageShell.css";
import "./DispatchWorkspace.css";

type PanelMode = "servers" | "player" | "buses" | "route" | "stops";
type NotificationCategory = ShiftDispatchEvent["category"];

type DispatchWorkspaceProps = {
  user: AccountUser;
  theme: "dark" | "light";
  isLoggingOut: boolean;
  onThemeToggle: () => void;
  onBack: () => void;
  onAuthRequired: () => void;
  onAccountSettings: () => void;
  onLogout: () => Promise<void> | void;
  onShiftEnded: () => Promise<void> | void;
};

const panelModes: Array<{
  id: PanelMode;
  label: string;
  icon: typeof Server;
}> = [
  { id: "servers", label: "Shift Server & Players", icon: UsersRound },
  { id: "player", label: "Live Player", icon: UserRound },
  { id: "buses", label: "Live Buses", icon: BusFront },
  { id: "route", label: "Route Map", icon: Route },
  { id: "stops", label: "Stop Select", icon: MapPin },
];

const categoryColors: Record<NotificationCategory, string> = {
  joins: "#22c55e",
  leaves: "#f87171",
  cash: "#facc15",
  bus: "#38bdf8",
  route: "#fb923c",
  stop: "#60a5fa",
  team: "#c084fc",
  other: "#94a3b8",
};

const categoryLabels: Record<NotificationCategory, string> = {
  joins: "Joins",
  leaves: "Leaves",
  cash: "Cash",
  bus: "Bus",
  route: "Route",
  stop: "Stops",
  team: "Team",
  other: "Other",
};

const defaultCategories: Record<NotificationCategory, boolean> = {
  joins: true,
  leaves: true,
  cash: true,
  bus: true,
  route: true,
  stop: true,
  team: true,
  other: true,
};

function readStoredBoolean(key: string, fallback: boolean) {
  try {
    const value = localStorage.getItem(key);
    if (value === "true") return true;
    if (value === "false") return false;
  } catch {
    // Keep the default when storage is unavailable.
  }
  return fallback;
}

function readStoredCategories() {
  try {
    const value = localStorage.getItem("net-shifts.dispatch.notificationCategories");
    if (!value) return defaultCategories;
    const parsed = JSON.parse(value) as Partial<Record<NotificationCategory, boolean>>;
    return { ...defaultCategories, ...parsed };
  } catch {
    return defaultCategories;
  }
}

function toNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatValue(value: unknown, suffix = "") {
  if (value === null || value === undefined || value === "") return "N/A";
  return `${value}${suffix}`;
}

function formatRelativeTime(value: string | null | undefined) {
  if (!value) return "Waiting";
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "Unknown";
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 5) return "Just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

function avatarUrl(userId: number) {
  const api = (
    import.meta.env.VITE_ACCOUNTS_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    "https://api.netransit.net"
  ).replace(/\/+$/, "");
  return `${api}/proxy/avatar/${userId}`;
}

function normalizePlayer(player: ShiftPlayerPresence): MapServer["players"][number] {
  const position = player.position || {};
  return {
    userId: toNumber(player.robloxUserId) || 0,
    username: player.username?.trim() || "Unknown player",
    displayName: player.displayName?.trim() || player.username?.trim() || "Unknown player",
    role: player.role?.trim() || player.team?.trim() || "N/A",
    team: player.team?.trim() || player.role?.trim() || "N/A",
    teamColor: player.teamColor || null,
    rank: player.rank || null,
    miles: toNumber(player.miles),
    speedMph: toNumber(player.speedMph),
    speed: toNumber(player.speedMph),
    vehicle: player.vehicle || null,
    bus: player.bus || null,
    routeCode: player.routeCode || null,
    currentStopCode: player.currentStopCode || null,
    nextStop: null,
    orderedRouteStops: null,
    freedriveEnabled: player.freedriveEnabled ?? null,
    cash: toNumber(player.cash),
    position: {
      worldX: toNumber(position.worldX ?? position.x),
      worldZ: toNumber(position.worldZ ?? position.z),
      mapX: toNumber(position.mapX),
      mapY: toNumber(position.mapY),
    },
  };
}

function getPlayerLabel(player: ShiftPlayerPresence) {
  return player.displayName || player.username || `User ${player.robloxUserId ?? "N/A"}`;
}

function getEventSnapshot(event: ShiftDispatchEvent, key: "previous" | "current") {
  const value = event.payload?.[key];
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function describeEvent(event: ShiftDispatchEvent) {
  const previous = getEventSnapshot(event, "previous");
  const current = getEventSnapshot(event, "current");
  const player =
    event.displayName ||
    event.username ||
    String(current?.displayName || current?.username || previous?.displayName || previous?.username || "Player");
  switch (event.type) {
    case "player_joined":
      return { title: `${player} joined`, detail: "Entered the Lower Mystic shift server." };
    case "player_left":
      return { title: `${player} left`, detail: "Left the Lower Mystic shift server." };
    case "route_changed":
      return { title: `${player} changed route`, detail: `${previous?.routeCode || "None"} → ${current?.routeCode || "None"}` };
    case "stop_changed":
      return { title: `${player} advanced`, detail: `${previous?.currentStop || "No stop"} → ${current?.currentStop || "No stop"}` };
    case "bus_changed":
      return { title: `${player} changed bus`, detail: `${previous?.bus || previous?.vehicle || "None"} → ${current?.bus || current?.vehicle || "None"}` };
    case "team_changed":
      return { title: `${player} changed team`, detail: `${previous?.team || previous?.role || "None"} → ${current?.team || current?.role || "None"}` };
    case "cash_changed":
      return { title: `${player} cash updated`, detail: current?.cash === undefined ? null : `$${Number(current.cash).toLocaleString()}` };
    default:
      return { title: event.message || `${player} updated`, detail: null };
  }
}

function DispatchStateScreen({
  eyebrow,
  title,
  description,
  loading = false,
  onBack,
}: {
  eyebrow: string;
  title: string;
  description: string;
  loading?: boolean;
  onBack: () => void;
}) {
  return (
    <main className="dispatch-state-screen">
      <button type="button" className="dispatch-back-button" onClick={onBack}>
        <ChevronLeft size={17} /> Roles
      </button>
      <div className="dispatch-state-content">
        <p>{eyebrow}</p>
        {loading ? <span className="dispatch-spinner" aria-label="Loading" /> : <LocateFixed size={34} />}
        <h1>{title}</h1>
        <span>{description}</span>
      </div>
    </main>
  );
}

export function DispatcherAccessPage({
  accountComplete,
  onBack,
  onLogin,
}: {
  accountComplete: boolean;
  onBack: () => void;
  onLogin: () => void;
}) {
  return (
    <main className="dispatch-state-screen">
      <button type="button" className="dispatch-back-button" onClick={onBack}>
        <ChevronLeft size={17} /> Roles
      </button>
      <div className="dispatch-state-content">
        <p>Shift dispatch</p>
        <ShieldCheck size={38} />
        <h1>{accountComplete ? "Supervisor access required" : "Complete your NET account"}</h1>
        <span>
          {accountComplete
            ? "Dispatcher is temporarily limited to accounts with Supervisor or higher shift permissions."
            : "Link both Roblox and Discord before opening Dispatcher."}
        </span>
        {!accountComplete ? (
          <button type="button" className="dispatch-access-action" onClick={onLogin}>
            Open account setup
          </button>
        ) : null}
      </div>
    </main>
  );
}

function PlayerRow({
  player,
  selected,
  compact,
  onSelect,
}: {
  player: ShiftPlayerPresence;
  selected: boolean;
  compact: boolean;
  onSelect: () => void;
}) {
  const userId = toNumber(player.robloxUserId) || 0;
  const speedMph = toNumber(player.speedMph);
  return (
    <button
      type="button"
      className={`dispatch-player-row${selected ? " dispatch-player-row--selected" : ""}${compact ? " dispatch-player-row--compact" : ""}`}
      onClick={onSelect}
    >
      <img src={avatarUrl(userId)} alt="" />
      <span className="dispatch-player-identity">
        <strong>{getPlayerLabel(player)}</strong>
        <small>@{player.username || "unknown"}</small>
      </span>
      <span className="dispatch-player-facts">
        <span><small>Vehicle</small>{formatValue(player.vehicle || player.bus)}</span>
        <span><small>Speed</small>{formatValue(speedMph === null ? null : Math.round(speedMph), " mph")}</span>
        <span><small>Route</small>{formatValue(player.routeCode)}</span>
        <span><small>Current stop</small>{formatValue(player.currentStopCode)}</span>
      </span>
    </button>
  );
}

function SettingsOverlay({
  user,
  theme,
  compactLists,
  notificationsVisible,
  categories,
  onClose,
  onThemeToggle,
  onCompactChange,
  onNotificationsChange,
  onCategoryChange,
  onAccountSettings,
  onLogout,
}: {
  user: AccountUser;
  theme: "dark" | "light";
  compactLists: boolean;
  notificationsVisible: boolean;
  categories: Record<NotificationCategory, boolean>;
  onClose: () => void;
  onThemeToggle: () => void;
  onCompactChange: (value: boolean) => void;
  onNotificationsChange: (value: boolean) => void;
  onCategoryChange: (category: NotificationCategory, value: boolean) => void;
  onAccountSettings: () => void;
  onLogout: () => void;
}) {
  const [section, setSection] = useState<"general" | "notifications" | "theme" | "account">("general");
  return (
    <div className="dispatch-modal-backdrop" role="dialog" aria-modal="true" aria-label="Dispatcher settings">
      <section className="dispatch-settings-modal">
        <button type="button" className="dispatch-modal-close" onClick={onClose} aria-label="Close settings"><X size={18} /></button>
        <aside>
          <p>Dashboard preferences</p>
          <h2>Settings</h2>
          <nav>
            {([
              ["general", Cog, "General"],
              ["notifications", Bell, "Notifications"],
              ["theme", Settings, "Theme"],
              ["account", CircleUserRound, "Account"],
            ] as const).map(([id, Icon, label]) => (
              <button key={id} type="button" className={section === id ? "active" : ""} onClick={() => setSection(id)}>
                <Icon size={16} /> {label}
              </button>
            ))}
          </nav>
        </aside>
        <div className="dispatch-settings-content">
          {section === "general" ? (
            <>
              <header><strong>Workspace</strong><span>Control the density of the single-server player list.</span></header>
              <label className="dispatch-setting-row">
                <span><strong>Compact List Mode</strong><small>Use denser rows in Shift Server & Players.</small></span>
                <input type="checkbox" checked={compactLists} onChange={(event) => onCompactChange(event.target.checked)} />
              </label>
            </>
          ) : null}
          {section === "notifications" ? (
            <>
              <header><strong>Live Notifications</strong><span>Choose which Lower Mystic shift events appear.</span></header>
              <label className="dispatch-setting-row">
                <span><strong>Show Event Stack</strong><small>Keep the live event panel enabled.</small></span>
                <input type="checkbox" checked={notificationsVisible} onChange={(event) => onNotificationsChange(event.target.checked)} />
              </label>
              <div className="dispatch-category-grid">
                {(Object.keys(categories) as NotificationCategory[]).map((category) => (
                  <button
                    type="button"
                    key={category}
                    className={categories[category] ? "active" : ""}
                    onClick={() => onCategoryChange(category, !categories[category])}
                  >
                    <i style={{ background: categoryColors[category] }} />
                    <strong>{categoryLabels[category]}</strong>
                  </button>
                ))}
              </div>
            </>
          ) : null}
          {section === "theme" ? (
            <>
              <header><strong>Appearance</strong><span>Theme remains shared with the rest of Shift Dashboard.</span></header>
              <label className="dispatch-setting-row">
                <span><strong>Dark Mode</strong><small>Use the production operations-map color scheme.</small></span>
                <input type="checkbox" checked={theme === "dark"} onChange={onThemeToggle} />
              </label>
            </>
          ) : null}
          {section === "account" ? (
            <>
              <header><strong>Linked Accounts</strong><span>Dispatcher uses the shared NET Roblox and Discord identity.</span></header>
              <div className="dispatch-account-card">
                {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : <CircleUserRound size={32} />}
                <span><strong>{user.displayName || user.username}</strong><small>@{user.username}</small></span>
                <button type="button" onClick={onAccountSettings}>Manage</button>
              </div>
              <div className="dispatch-account-card">
                {user.discord?.avatarUrl ? <img src={user.discord.avatarUrl} alt="" /> : <CircleUserRound size={32} />}
                <span><strong>{user.discord?.serverDisplayName || user.discord?.globalName || user.discord?.username || "Discord"}</strong><small>@{user.discord?.username || "not linked"}</small></span>
                <button type="button" onClick={onAccountSettings}>Manage</button>
              </div>
              <button type="button" className="dispatch-danger-button" onClick={onLogout}><LogOut size={16} /> Log out</button>
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function ServerToolsModal({
  shiftId,
  onClose,
  onEnded,
}: {
  shiftId: string;
  onClose: () => void;
  onEnded: () => Promise<void> | void;
}) {
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"banner" | "clear" | "end" | null>(null);

  async function updateBanner(clear = false) {
    setPending(clear ? "clear" : "banner");
    setError(null);
    setNotice(null);
    try {
      await setShiftDispatchBanner(shiftId, clear ? "" : message);
      setNotice(clear ? "Server banner cleared." : "Server banner queued.");
      if (clear) setMessage("");
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Banner command failed.");
    } finally {
      setPending(null);
    }
  }

  async function handleEndShift() {
    if (!window.confirm("End the active shift? Hub routing will close and the Discord closing announcement will be queued.")) return;
    setPending("end");
    setError(null);
    try {
      await endShift(shiftId);
      await onEnded();
      onClose();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "The shift could not be ended.");
      setPending(null);
    }
  }

  return (
    <div className="dispatch-modal-backdrop" role="dialog" aria-modal="true" aria-label="Shift server tools">
      <section className="dispatch-tools-modal">
        <button type="button" className="dispatch-modal-close" onClick={onClose} aria-label="Close tools"><X size={18} /></button>
        <p>Lower Mystic Shift Server</p>
        <h2>Server tools</h2>
        <label>
          <span>Server banner</span>
          <textarea value={message} maxLength={500} onChange={(event) => setMessage(event.target.value)} placeholder="Message shown to everyone in the shift server" />
        </label>
        <div className="dispatch-tools-actions">
          <button type="button" disabled={!message.trim() || Boolean(pending)} onClick={() => void updateBanner(false)}>
            {pending === "banner" ? "Sending…" : "Update banner"}
          </button>
          <button type="button" disabled={Boolean(pending)} onClick={() => void updateBanner(true)}>
            {pending === "clear" ? "Clearing…" : "Clear banner"}
          </button>
        </div>
        <div className="dispatch-end-shift-card">
          <span><strong>End active shift</strong><small>Close Hub routing and queue the existing Shift Over announcement.</small></span>
          <button type="button" disabled={Boolean(pending)} onClick={() => void handleEndShift()}>
            {pending === "end" ? "Ending…" : "End shift"}
          </button>
        </div>
        {notice ? <p className="dispatch-tools-notice">{notice}</p> : null}
        {error ? <p className="dispatch-tools-error">{error}</p> : null}
      </section>
    </div>
  );
}

export function DispatchWorkspace({
  user,
  theme,
  isLoggingOut,
  onThemeToggle,
  onBack,
  onAuthRequired,
  onAccountSettings,
  onLogout,
  onShiftEnded,
}: DispatchWorkspaceProps) {
  const [dispatch, setDispatch] = useState<ShiftDispatchState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [panelMode, setPanelMode] = useState<PanelMode>("servers");
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);
  const [selectedStopName, setSelectedStopName] = useState<string | null>(null);
  const [centerPlayerNonce, setCenterPlayerNonce] = useState(0);
  const [centerStopNonce, setCenterStopNonce] = useState(0);
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [compactLists, setCompactLists] = useState(() => readStoredBoolean("net-shifts.dispatch.compactLists", false));
  const [notificationsVisible, setNotificationsVisible] = useState(() => readStoredBoolean("net-shifts.dispatch.notificationsVisible", true));
  const [notificationsCollapsed, setNotificationsCollapsed] = useState(true);
  const [categories, setCategories] = useState<Record<NotificationCategory, boolean>>(readStoredCategories);
  const [events, setEvents] = useState<ShiftDispatchEvent[]>([]);
  const afterEventIdRef = useRef(0);
  const eventShiftIdRef = useRef<string | null>(null);

  const loadDispatch = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    try {
      const state = await getShiftDispatch();
      setDispatch(state);
      setError(null);
    } catch (nextError) {
      if (nextError instanceof ShiftApiError && nextError.status === 401) {
        setDispatch(null);
        setError("Sign in again to continue using Dispatcher.");
        onAuthRequired();
      } else if (nextError instanceof ShiftApiError && nextError.status === 403) {
        setDispatch(null);
        setError("Supervisor access is required for Dispatcher.");
      } else {
        setError(nextError instanceof Error ? nextError.message : "Dispatcher service could not be reached.");
      }
    } finally {
      if (initial) setLoading(false);
    }
  }, [onAuthRequired]);

  useEffect(() => {
    void loadDispatch(true);
    const interval = window.setInterval(() => void loadDispatch(false), 5_000);
    return () => window.clearInterval(interval);
  }, [loadDispatch]);

  useEffect(() => {
    try {
      localStorage.setItem("net-shifts.dispatch.compactLists", String(compactLists));
      localStorage.setItem("net-shifts.dispatch.notificationsVisible", String(notificationsVisible));
      localStorage.setItem("net-shifts.dispatch.notificationCategories", JSON.stringify(categories));
    } catch {
      // Preferences remain active for this session.
    }
  }, [categories, compactLists, notificationsVisible]);

  const shiftId = dispatch?.shift?.id || null;
  useEffect(() => {
    if (!shiftId || dispatch?.availability !== "online") {
      setEvents([]);
      afterEventIdRef.current = 0;
      eventShiftIdRef.current = null;
      return;
    }

    let cancelled = false;
    let seeded = eventShiftIdRef.current === shiftId;
    if (!seeded) {
      eventShiftIdRef.current = shiftId;
      afterEventIdRef.current = 0;
      setEvents([]);
    }
    const run = async () => {
      try {
        const response = await getShiftDispatchEvents(shiftId, {
          afterId: afterEventIdRef.current,
          limit: 50,
          seedLatest: !seeded,
        });
        if (cancelled) return;
        seeded = true;
        afterEventIdRef.current = response.nextAfterId;
        if (response.events.length > 0) {
          setEvents((current) => {
            const known = new Set(current.map((event) => event.id));
            return [...current, ...response.events.filter((event) => !known.has(event.id))].slice(-80);
          });
        }
      } catch {
        // Dispatch-state polling owns the visible connection error state.
      }
    };
    void run();
    const interval = window.setInterval(run, 1_200);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [dispatch?.availability, shiftId]);

  const players = dispatch?.players || [];
  const selectedPlayer = useMemo(
    () => players.find((player) => toNumber(player.robloxUserId) === selectedPlayerId) || null,
    [players, selectedPlayerId],
  );
  const selectedRouteStops = useMemo(
    () => getFallbackOrderedStopsForRoute(selectedPlayer?.routeCode || null) || [],
    [selectedPlayer?.routeCode],
  );
  const currentStopIndex = selectedPlayer?.currentStopCode
    ? selectedRouteStops.findIndex(
        (stop) => normalizeStopNameKey(stop) === normalizeStopNameKey(selectedPlayer.currentStopCode),
      )
    : -1;
  const nextStop = currentStopIndex >= 0 ? selectedRouteStops[currentStopIndex + 1] || null : null;

  const mapServers = useMemo<MapServer[]>(() => {
    if (!dispatch?.server?.serverKey) return [];
    const [placeId, jobId] = dispatch.server.serverKey.split(":");
    return [
      {
        serverId: dispatch.server.serverKey,
        placeId: toNumber(placeId),
        jobId: jobId || dispatch.server.robloxJobId || null,
        updatedAt: dispatch.lastUpdatedAt || new Date().toISOString(),
        players: players.map(normalizePlayer).filter((player) => player.userId > 0),
      },
    ];
  }, [dispatch?.lastUpdatedAt, dispatch?.server, players]);

  const filteredEvents = events.filter((event) => categories[event.category] !== false);
  const selectedStopBuses = selectedStopName
    ? players.filter(
        (player) => normalizeStopNameKey(player.currentStopCode) === normalizeStopNameKey(selectedStopName),
      )
    : [];

  function selectPlayer(player: ShiftPlayerPresence, center = false) {
    const userId = toNumber(player.robloxUserId);
    if (!userId) return;
    setSelectedPlayerId(userId);
    if (center) setCenterPlayerNonce((value) => value + 1);
  }

  function selectStop(stopName: string, center = true) {
    setSelectedStopName(stopName);
    if (center) setCenterStopNonce((value) => value + 1);
  }

  async function handleShiftEnded() {
    setDispatch((current) => current ? {
      ...current,
      availability: "no_shift",
      shift: null,
      server: null,
      players: [],
      buses: [],
      counts: { players: 0, buses: 0 },
      lastUpdatedAt: null,
    } : current);
    setToolsOpen(false);
    await onShiftEnded();
  }

  if (loading && !dispatch) {
    return <DispatchStateScreen eyebrow="NET Shifts" title="Connecting to dispatch" description="Checking the Lower Mystic shift server." loading onBack={onBack} />;
  }
  if (error && !dispatch) {
    return <DispatchStateScreen eyebrow="Dispatcher unavailable" title="Unable to open dispatch" description={error} onBack={onBack} />;
  }
  if (!dispatch || dispatch.availability === "no_shift") {
    return <DispatchStateScreen eyebrow="NET Shifts" title="No active shift" description="Dispatcher will unlock after a shift is started." onBack={onBack} />;
  }
  if (dispatch.availability === "starting") {
    return <DispatchStateScreen eyebrow="Lower Mystic" title="Starting shift server" description="The Hub is preparing the reserved server. Dispatch opens after its first heartbeat." loading onBack={onBack} />;
  }

  const stale = dispatch.availability === "stale" || Boolean(error);
  const drawerTitle = panelModes.find((mode) => mode.id === panelMode)?.label || "Shift Server & Players";

  return (
    <div className={`dispatch-workspace map-shell map-shell--has-panel-mode-row map-shell--drawer-open${theme === "light" ? " dispatch-workspace--light" : ""}`}>
      <div className="map-shell-map">
        <LiveMap
          servers={mapServers}
          highlightedPlayerId={selectedPlayerId}
          selectedStopName={selectedStopName}
          stopOverlayContext={{
            mode: "live",
            routeCode: selectedPlayer?.routeCode || null,
            currentStop: selectedPlayer?.currentStopCode || null,
            nextStop,
          }}
          onSelectPlayer={(value) => {
            const next = typeof value === "function" ? value(selectedPlayerId) : value;
            setSelectedPlayerId(next);
          }}
          onSelectStop={setSelectedStopName}
          followSelected
          centerOnPlayerRequest={selectedPlayerId ? { userId: selectedPlayerId, nonce: centerPlayerNonce } : null}
          centerOnStopRequest={selectedStopName ? { stopName: selectedStopName, nonce: centerStopNonce } : null}
          isFullscreen={isMapFullscreen}
          onToggleFullscreen={() => setIsMapFullscreen((value) => !value)}
          onExitFullscreen={() => setIsMapFullscreen(false)}
          controlsTopOffset={80}
        />
      </div>

      <div className="overlayLayer">
        <div className="map-shell-overlay-layout">
          <div className="page-shell__container map-shell-overlay-container">
            <div className="map-shell-header-grid">
              <div className="map-shell-top-left dispatch-brand-card">
                <p>Shift dispatch</p>
                <h1>Operations Pulse</h1>
                <nav><button type="button" className="active">Main</button></nav>
              </div>
            </div>

            <div className="map-shell-panel-mode-row map-shell-card dispatch-panel-mode-row" aria-label="Dispatcher panels">
              <span>Panels</span>
              {panelModes.map(({ id, label, icon: Icon }) => (
                <button
                  type="button"
                  key={id}
                  className={panelMode === id ? "active" : ""}
                  title={label}
                  aria-label={label}
                  onClick={() => setPanelMode(id)}
                >
                  <Icon size={16} />
                </button>
              ))}
            </div>

            <div className="map-shell-content-grid">
              <div className="drawerHost">
                <aside className="drawerPanel mapDrawer drawerPanel--open">
                  <div className="map-shell-drawer-header">
                    <div><p className="muted small">Selection</p><h2>{drawerTitle}</h2></div>
                  </div>
                  <div className="map-shell-drawer-body">
                    <div key={panelMode} className={`left-panel-view left-panel-view--${panelMode}`}>
                      {panelMode === "servers" ? (
                        <div className="server-grid">
                          <article className="server-card server-card-selected">
                            <div className="server-header">
                              <div>
                                <p className="muted">Shift server</p>
                                <h3>Lower Mystic Shift Server</h3>
                                <p className="muted small">Updated {formatRelativeTime(dispatch.lastUpdatedAt)}</p>
                              </div>
                              <div className="server-actions">
                                <button type="button" className="view-map" onClick={() => setPanelMode("servers")}>View</button>
                                <button type="button" className="view-map" onClick={() => setToolsOpen(true)}>Tools</button>
                                {dispatch.hubDeepLink ? <a className="join-button" href={dispatch.hubDeepLink}>Join</a> : null}
                              </div>
                            </div>
                            <div className="dispatch-player-list">
                              {players.length > 0 ? players.map((player) => (
                                <PlayerRow
                                  key={String(player.robloxUserId)}
                                  player={player}
                                  selected={selectedPlayerId === toNumber(player.robloxUserId)}
                                  compact={compactLists}
                                  onSelect={() => selectPlayer(player)}
                                />
                              )) : <p className="dispatch-empty-copy">No players are currently in the shift server.</p>}
                            </div>
                          </article>
                        </div>
                      ) : null}

                      {panelMode === "player" ? (
                        selectedPlayer ? (
                          <section className="dispatch-detail-panel">
                            <header>
                              <img src={avatarUrl(toNumber(selectedPlayer.robloxUserId) || 0)} alt="" />
                              <div><h3>{getPlayerLabel(selectedPlayer)}</h3><p>@{selectedPlayer.username || "unknown"}</p></div>
                              <button type="button" onClick={() => selectPlayer(selectedPlayer, true)}><LocateFixed size={16} /> Center</button>
                            </header>
                            <div className="dispatch-stat-grid">
                              <span><small>Role</small><strong>{formatValue(selectedPlayer.role || selectedPlayer.team)}</strong></span>
                              <span><small>Rank</small><strong>{formatValue(selectedPlayer.rank)}</strong></span>
                              <span><small>Vehicle</small><strong>{formatValue(selectedPlayer.vehicle)}</strong></span>
                              <span><small>Bus</small><strong>{formatValue(selectedPlayer.bus)}</strong></span>
                              <span><small>Speed</small><strong>{formatValue(Math.round(toNumber(selectedPlayer.speedMph) || 0), " mph")}</strong></span>
                              <span><small>Miles</small><strong>{formatValue((toNumber(selectedPlayer.miles) || 0).toFixed(2))}</strong></span>
                              <span><small>Cash</small><strong>${(toNumber(selectedPlayer.cash) || 0).toLocaleString()}</strong></span>
                              <span><small>Mode</small><strong>{selectedPlayer.freedriveEnabled ? "Freedrive" : "Service"}</strong></span>
                            </div>
                            <div className="dispatch-route-summary">
                              <span><small>Route</small><strong>{formatValue(selectedPlayer.routeCode)}</strong></span>
                              <span><small>Current stop</small><strong>{formatValue(selectedPlayer.currentStopCode)}</strong></span>
                              <span><small>Next stop</small><strong>{formatValue(nextStop)}</strong></span>
                              <button type="button" onClick={() => setPanelMode("route")}>View route</button>
                            </div>
                          </section>
                        ) : <p className="dispatch-empty-copy">Select a player from the map or server list.</p>
                      ) : null}

                      {panelMode === "buses" ? (
                        <section className="dispatch-list-panel">
                          {(dispatch.buses || []).length > 0 ? dispatch.buses.map((bus: ShiftBusPresence) => (
                            <button
                              type="button"
                              key={bus.vehicleId}
                              onClick={() => {
                                const player = players.find((row) => toNumber(row.robloxUserId) === toNumber(bus.operatorRobloxUserId));
                                if (player) { selectPlayer(player, true); setPanelMode("player"); }
                              }}
                            >
                              <BusFront size={19} />
                              <span><strong>{bus.vehicleName || bus.vehicleId}</strong><small>{bus.vehicleType || "Unknown bus"}</small></span>
                              <span><small>Route</small><strong>{formatValue(bus.routeCode)}</strong></span>
                              <span><small>Operator</small><strong>{formatValue(bus.operatorUsername)}</strong></span>
                              <span><small>Speed</small><strong>{formatValue(Math.round(toNumber(bus.speedMph) || 0), " mph")}</strong></span>
                            </button>
                          )) : <p className="dispatch-empty-copy">No live buses are reporting.</p>}
                        </section>
                      ) : null}

                      {panelMode === "route" ? (
                        selectedPlayer && selectedRouteStops.length > 0 ? (
                          <section className="dispatch-route-panel">
                            <header><span>Route {selectedPlayer.routeCode}</span><strong>{currentStopIndex >= 0 ? `${currentStopIndex + 1} / ${selectedRouteStops.length}` : "Waiting for stop"}</strong></header>
                            <div>
                              {selectedRouteStops.map((stop, index) => (
                                <button
                                  type="button"
                                  key={`${stop}-${index}`}
                                  className={index < currentStopIndex ? "passed" : index === currentStopIndex ? "current" : index === currentStopIndex + 1 ? "next" : ""}
                                  onClick={() => { selectStop(stop); setPanelMode("stops"); }}
                                >
                                  <i /> <span>{stop}</span>
                                </button>
                              ))}
                            </div>
                          </section>
                        ) : <p className="dispatch-empty-copy">Select an in-service player to view the ordered route.</p>
                      ) : null}

                      {panelMode === "stops" ? (
                        <section className="dispatch-stop-panel">
                          <div className="dispatch-stop-list">
                            {stopsWorld.map((stop) => (
                              <button
                                type="button"
                                key={stop.name}
                                className={selectedStopName === stop.name ? "active" : ""}
                                onClick={() => selectStop(stop.name)}
                              >
                                <MapPin size={14} /> <span>{stop.name}</span>
                              </button>
                            ))}
                          </div>
                          <div className="dispatch-stop-detail">
                            <h3>{selectedStopName || "Select a stop"}</h3>
                            {selectedStopName ? (
                              selectedStopBuses.length > 0 ? selectedStopBuses.map((player) => (
                                <button type="button" key={String(player.robloxUserId)} onClick={() => { selectPlayer(player, true); setPanelMode("player"); }}>
                                  <BusFront size={15} /> {getPlayerLabel(player)} · Route {player.routeCode || "N/A"}
                                </button>
                              )) : <p>No buses currently reporting at this stop.</p>
                            ) : <p>Choose a stop to center the map and inspect service.</p>}
                          </div>
                        </section>
                      ) : null}
                    </div>
                  </div>
                </aside>
              </div>
            </div>

            <div className="topRightStack">
              <div className="topRightHud">
                <div className="map-shell-card topRightStatCard"><p>Players Online</p><strong>{dispatch.counts.players}</strong></div>
                <div className="map-shell-card topRightStatCard"><p>Shift Server</p><strong>{stale ? "Stale" : "Online"}</strong></div>
                <div className="map-shell-card topRightStatCard"><p>Last Updated</p><strong>{formatRelativeTime(dispatch.lastUpdatedAt)}</strong></div>
                <div className="map-shell-card topRightChipRow">
                  <div className={`status-chip${stale ? " status-chip--stale" : ""}`}><span className="dot" />{stale ? "Reconnecting" : "Live"}</div>
                  <div className="account-menu">
                    <button type="button" className="account-trigger" onClick={() => setMenuOpen((value) => !value)} aria-expanded={menuOpen}>
                      {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="account-avatar" /> : <span className="avatar-fallback">{user.username?.charAt(0).toUpperCase()}</span>}
                      <span className="account-name">{user.username}</span>
                    </button>
                    {menuOpen ? (
                      <div className="account-dropdown">
                        <button type="button" className="account-item" onClick={() => { setMenuOpen(false); onThemeToggle(); }}>Switch to {theme === "dark" ? "light" : "dark"} mode</button>
                        <button type="button" className="account-item" onClick={() => { setMenuOpen(false); setSettingsOpen(true); }}>Settings</button>
                        <button type="button" className="account-item" disabled={isLoggingOut} onClick={() => void onLogout()}>{isLoggingOut ? "Logging out…" : "Log out"}</button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            {notificationsVisible ? (
              <div className="bottomRightStack dispatch-events-stack">
                <div className="dispatch-events-header">
                  <span>Lower Mystic</span>
                  <button type="button" onClick={() => setNotificationsCollapsed((value) => !value)}>
                    {notificationsCollapsed ? <Bell size={14} /> : <BellOff size={14} />}
                    {notificationsCollapsed ? `Show Events${filteredEvents.length ? ` (${filteredEvents.length})` : ""}` : "Hide Events"}
                  </button>
                </div>
                {!notificationsCollapsed ? (
                  <div className="dispatch-events-panel">
                    {filteredEvents.length === 0 ? <p>Listening for shift events.</p> : filteredEvents.slice().reverse().map((event) => {
                      const copy = describeEvent(event);
                      return (
                        <button
                          type="button"
                          key={event.id}
                          style={{ borderLeftColor: categoryColors[event.category] }}
                          onClick={() => {
                            const player = players.find((row) => toNumber(row.robloxUserId) === event.robloxUserId);
                            if (player) { selectPlayer(player, true); setPanelMode("player"); }
                          }}
                        >
                          <span><strong>{copy.title}</strong><small>{formatRelativeTime(event.createdAt || new Date(event.ts * 1000).toISOString())}</small></span>
                          {copy.detail ? <p>{copy.detail}</p> : null}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <button type="button" className="dispatch-floating-back" onClick={onBack}><ChevronLeft size={16} /> Roles</button>

      {stale ? (
        <div className="dispatch-stale-cover">
          <span className="dispatch-spinner" />
          <h2>Reconnecting to Lower Mystic</h2>
          <p>{error || "The server heartbeat is stale. Live controls are paused until telemetry returns."}</p>
        </div>
      ) : null}

      {settingsOpen ? (
        <SettingsOverlay
          user={user}
          theme={theme}
          compactLists={compactLists}
          notificationsVisible={notificationsVisible}
          categories={categories}
          onClose={() => setSettingsOpen(false)}
          onThemeToggle={onThemeToggle}
          onCompactChange={setCompactLists}
          onNotificationsChange={setNotificationsVisible}
          onCategoryChange={(category, value) => setCategories((current) => ({ ...current, [category]: value }))}
          onAccountSettings={() => { setSettingsOpen(false); onAccountSettings(); }}
          onLogout={() => void onLogout()}
        />
      ) : null}
      {toolsOpen && dispatch.shift ? (
        <ServerToolsModal shiftId={dispatch.shift.id} onClose={() => setToolsOpen(false)} onEnded={handleShiftEnded} />
      ) : null}
    </div>
  );
}
