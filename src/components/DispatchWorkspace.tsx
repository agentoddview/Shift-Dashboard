import { ChevronLeft, LocateFixed, ShieldCheck, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolveCurrentRunSelection } from "../api/routeRuns";
import type { AccountUser } from "../auth";
import type { Player, Server } from "../dashboard";
import { useCurrentRouteRun } from "../hooks/useCurrentRouteRun";
import { useRouteRun } from "../hooks/useRouteRun";
import LiveMap, { type StopOverlayContext } from "../LiveMap";
import { getFallbackOrderedStopsForRoute, normalizeStopNameKey } from "../map/routeStopOrdering";
import {
  endShift,
  getShiftDispatch,
  getShiftDispatchEvents,
  setShiftDispatchBanner,
  shiftsConfig,
  ShiftApiError,
  type ShiftDispatchEvent,
  type ShiftDispatchState,
  type ShiftPlayerPresence,
} from "../shifts";
import { formatRelativeTime } from "../utils/relativeTime";
import PlayerRow from "../PlayerRow";
import DispatchSettingsOverlay from "./DispatchSettingsOverlay";
import LiveBusMenu from "./LiveBusMenu";
import LiveNotificationsPanel, { type DispatchNotificationCategory } from "./LiveNotificationsPanel";
import LivePlayerMenu from "./LivePlayerMenu";
import MapShell from "./MapShell";
import PanelModeRow, { type PanelMode } from "./PanelModeRow";
import RouteTimelineMenu from "./RouteTimelineMenu";
import StopSelectMenu from "./StopSelectMenu";
import "maplibre-gl/dist/maplibre-gl.css";
import "../dashboardLayout.css";
import "../ProductionDispatch.css";
import "./MapShell.css";
import "./PageShell.css";
import "./DispatchLifecycle.css";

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

const SERVER_LABEL = "Lower Mystic Shift Server";
const CATEGORY_KEYS: DispatchNotificationCategory[] = [
  "joins",
  "leaves",
  "cash",
  "bus",
  "route",
  "stop",
  "team",
  "other",
];

const DEFAULT_CATEGORIES: Record<DispatchNotificationCategory, boolean> = {
  joins: true,
  leaves: true,
  cash: true,
  bus: true,
  route: true,
  stop: true,
  team: true,
  other: true,
};

const STORAGE = {
  compact: "net-shifts.dispatch.compactLists",
  notifications: "net-shifts.dispatch.notificationsVisible",
  categories: "net-shifts.dispatch.notificationCategories",
};

function readStoredBoolean(key: string, fallback: boolean) {
  try {
    const value = localStorage.getItem(key);
    if (value === "true") return true;
    if (value === "false") return false;
  } catch {
    // Session defaults remain usable when storage is unavailable.
  }
  return fallback;
}

function readStoredCategories() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE.categories) || "{}") as Partial<
      Record<DispatchNotificationCategory, boolean>
    >;
    return CATEGORY_KEYS.reduce<Record<DispatchNotificationCategory, boolean>>(
      (next, category) => {
        next[category] = parsed[category] ?? DEFAULT_CATEGORIES[category];
        return next;
      },
      { ...DEFAULT_CATEGORIES },
    );
  } catch {
    return { ...DEFAULT_CATEGORIES };
  }
}

function toNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function trimToNull(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function inferRouteData(player: ShiftPlayerPresence) {
  const orderedStops = getFallbackOrderedStopsForRoute(player.routeCode || null) || [];
  const currentStopKey = normalizeStopNameKey(player.currentStopCode);
  const currentIndex = currentStopKey
    ? orderedStops.findIndex((stop) => normalizeStopNameKey(stop) === currentStopKey)
    : -1;
  return {
    orderedStops,
    nextStop: currentIndex >= 0 ? orderedStops[currentIndex + 1] || null : null,
  };
}

function normalizePlayer(player: ShiftPlayerPresence): Player {
  const position = player.position || {};
  const route = inferRouteData(player);
  const username = player.username?.trim() || "Unknown player";
  return {
    userId: toNumber(player.robloxUserId) || 0,
    username,
    displayName: player.displayName?.trim() || username,
    role: player.role?.trim() || player.team?.trim() || "N/A",
    team: player.team?.trim() || player.role?.trim() || "N/A",
    teamColor: player.teamColor || null,
    rank: player.rank?.trim() || (player.groupRank == null ? null : String(player.groupRank)),
    miles: toNumber(player.miles),
    gameMiles: toNumber(player.miles),
    speedMph: toNumber(player.speedMph),
    speed: toNumber(player.speedMph),
    vehicle: player.vehicle || null,
    bus: player.bus || null,
    routeCode: player.routeCode || null,
    currentStopCode: player.currentStopCode || null,
    nextStop: route.nextStop,
    orderedRouteStops: route.orderedStops,
    stopsServed: toNumber(player.stopsServed),
    freedriveEnabled: player.freedriveEnabled ?? null,
    cash: toNumber(player.cash),
    // An absent telemetry status is unknown, not an explicit off-duty state.
    // Keep it empty so Stop Select still includes an otherwise valid live bus.
    status: player.status?.trim() || "",
    joinedAt: player.joinedAt || "",
    position: {
      worldX: toNumber(position.worldX ?? position.x),
      worldZ: toNumber(position.worldZ ?? position.z),
      mapX: toNumber(position.mapX),
      mapY: toNumber(position.mapY),
    },
  };
}

function getServerKey(dispatch: ShiftDispatchState) {
  if (dispatch.server?.serverKey?.trim()) return dispatch.server.serverKey.trim();
  const placeId = dispatch.server?.targetPlaceId || dispatch.shift?.game?.targetPlaceId || null;
  const jobId = dispatch.server?.robloxJobId || null;
  return placeId && jobId ? `${placeId}:${jobId}` : null;
}

function getAvatarProxyUrl(userId: number) {
  return `${shiftsConfig.shiftsApiUrl}/proxy/avatar/${encodeURIComponent(userId)}`;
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
    <main className="dispatch-lifecycle theme-dark">
      <button type="button" className="dispatch-lifecycle__back" onClick={onBack}>
        <ChevronLeft size={17} /> Roles
      </button>
      <div className="dispatch-lifecycle__content">
        <p>{eyebrow}</p>
        {loading ? <span className="dispatch-lifecycle__spinner" aria-label="Loading" /> : <LocateFixed size={34} />}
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
    <main className="dispatch-lifecycle theme-dark">
      <button type="button" className="dispatch-lifecycle__back" onClick={onBack}>
        <ChevronLeft size={17} /> Roles
      </button>
      <div className="dispatch-lifecycle__content">
        <p>Shift dispatch</p>
        <ShieldCheck size={38} />
        <h1>{accountComplete ? "Supervisor access required" : "Complete your NET account"}</h1>
        <span>
          {accountComplete
            ? "Dispatcher is limited to accounts with Supervisor or higher shift permissions."
            : "Link both Roblox and Discord before opening Dispatcher."}
        </span>
        {!accountComplete ? (
          <button type="button" className="dispatch-lifecycle__action" onClick={onLogin}>
            Open account setup
          </button>
        ) : null}
      </div>
    </main>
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
      await setShiftDispatchBanner(shiftId, clear ? "" : message.trim());
      setNotice(clear ? "Server banner cleared." : "Server banner queued for Lower Mystic.");
      if (clear) setMessage("");
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Banner command failed.");
    } finally {
      setPending(null);
    }
  }

  async function handleEndShift() {
    if (!window.confirm("End the active shift? Hub routing will close and the Shift Over announcement will be queued.")) return;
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
    <div className="dispatch-dialog-backdrop" role="dialog" aria-modal="true" aria-label="Shift server tools">
      <section className="dispatch-tools-dialog">
        <button type="button" className="dispatch-dialog-close" onClick={onClose} aria-label="Close tools">
          <X size={18} />
        </button>
        <p className="eyebrow">{SERVER_LABEL}</p>
        <h2>Server tools</h2>
        <label className="dispatch-tools-dialog__field">
          <span>Server banner</span>
          <textarea
            value={message}
            maxLength={500}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Message shown to everyone in the shift server"
          />
        </label>
        <div className="dispatch-tools-dialog__actions">
          <button type="button" disabled={!message.trim() || Boolean(pending)} onClick={() => void updateBanner(false)}>
            {pending === "banner" ? "Sending…" : "Update banner"}
          </button>
          <button type="button" disabled={Boolean(pending)} onClick={() => void updateBanner(true)}>
            {pending === "clear" ? "Clearing…" : "Clear banner"}
          </button>
        </div>
        <div className="dispatch-tools-dialog__danger">
          <span>
            <strong>End active shift</strong>
            <small>Close Hub routing and queue the existing Shift Over announcement.</small>
          </span>
          <button type="button" disabled={Boolean(pending)} onClick={() => void handleEndShift()}>
            {pending === "end" ? "Ending…" : "End shift"}
          </button>
        </div>
        {notice ? <p className="dispatch-tools-dialog__notice">{notice}</p> : null}
        {error ? <p className="dispatch-tools-dialog__error">{error}</p> : null}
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
  const [accessDenied, setAccessDenied] = useState(false);
  const [panelMode, setPanelMode] = useState<PanelMode>("servers");
  const [selectionKind, setSelectionKind] = useState<"player" | "stop" | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);
  const [selectedStopName, setSelectedStopName] = useState<string | null>(null);
  const [activeRouteRunId, setActiveRouteRunId] = useState<string | null>(null);
  const [selectedRouteRunId, setSelectedRouteRunId] = useState<string | null>(null);
  const [centerPlayerNonce, setCenterPlayerNonce] = useState(0);
  const [centerStopNonce, setCenterStopNonce] = useState(0);
  const [resetViewNonce, setResetViewNonce] = useState(0);
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [compactLists, setCompactLists] = useState(() => readStoredBoolean(STORAGE.compact, false));
  const [notificationsVisible, setNotificationsVisible] = useState(() =>
    readStoredBoolean(STORAGE.notifications, true),
  );
  const [notificationsCollapsed, setNotificationsCollapsed] = useState(true);
  const [categories, setCategories] = useState<Record<DispatchNotificationCategory, boolean>>(readStoredCategories);
  const [events, setEvents] = useState<ShiftDispatchEvent[]>([]);
  const [eventError, setEventError] = useState<string | null>(null);
  const [avatarMap, setAvatarMap] = useState<Record<number, string>>({});
  const afterEventIdRef = useRef(0);
  const eventShiftIdRef = useRef<string | null>(null);
  const defaultRunSelectionRef = useRef<string | null>(null);
  const previousCurrentRunIdRef = useRef<string | null | undefined>(undefined);

  const loadDispatch = useCallback(
    async (initial = false) => {
      if (initial) setLoading(true);
      try {
        const state = await getShiftDispatch();
        setDispatch(state);
        setError(null);
        setAccessDenied(false);
      } catch (nextError) {
        if (nextError instanceof ShiftApiError && nextError.status === 401) {
          setDispatch(null);
          setError("Sign in again to continue using Dispatcher.");
          onAuthRequired();
        } else if (nextError instanceof ShiftApiError && nextError.status === 403) {
          setDispatch(null);
          setAccessDenied(true);
          setError(null);
        } else {
          setError(nextError instanceof Error ? nextError.message : "Dispatcher service could not be reached.");
        }
      } finally {
        if (initial) setLoading(false);
      }
    },
    [onAuthRequired],
  );

  useEffect(() => {
    void loadDispatch(true);
    const interval = window.setInterval(() => void loadDispatch(false), 5_000);
    return () => window.clearInterval(interval);
  }, [loadDispatch]);

  useEffect(() => {
    if (error || (dispatch && dispatch.availability !== "online")) {
      setSettingsOpen(false);
      setToolsOpen(false);
    }
  }, [dispatch, error]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE.compact, String(compactLists));
      localStorage.setItem(STORAGE.notifications, String(notificationsVisible));
      localStorage.setItem(STORAGE.categories, JSON.stringify(categories));
    } catch {
      // Preferences remain active for this session.
    }
  }, [categories, compactLists, notificationsVisible]);

  const shiftId = dispatch?.shift?.id || null;
  useEffect(() => {
    if (!shiftId || dispatch?.availability !== "online") {
      setEvents([]);
      setEventError(null);
      afterEventIdRef.current = 0;
      eventShiftIdRef.current = null;
      return;
    }

    let cancelled = false;
    let running = false;
    if (eventShiftIdRef.current !== shiftId) {
      afterEventIdRef.current = 0;
      setEvents([]);
    }

    const run = async () => {
      if (running) return;
      running = true;
      const seedLatest = eventShiftIdRef.current !== shiftId;
      try {
        const response = await getShiftDispatchEvents(shiftId, {
          afterId: afterEventIdRef.current,
          limit: 50,
          seedLatest,
        });
        if (cancelled) return;
        if (seedLatest) eventShiftIdRef.current = shiftId;
        afterEventIdRef.current = response.nextAfterId;
        setEventError(null);
        if (response.events.length > 0) {
          setEvents((current) => {
            const known = new Set(current.map((event) => event.id));
            return [...current, ...response.events.filter((event) => !known.has(event.id))].slice(-80);
          });
        }
      } catch (nextError) {
        if (!cancelled) setEventError(nextError instanceof Error ? nextError.message : "Live events unavailable.");
      } finally {
        running = false;
      }
    };

    void run();
    const interval = window.setInterval(() => void run(), 1_200);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [dispatch?.availability, shiftId]);

  const players = dispatch?.players || [];
  const normalizedPlayers = useMemo(
    () => players.map(normalizePlayer).filter((player) => player.userId > 0),
    [players],
  );
  const serverKey = dispatch ? getServerKey(dispatch) : null;
  const servers = useMemo<Server[]>(() => {
    if (!dispatch || !serverKey) return [];
    const separator = serverKey.indexOf(":");
    const placeId = separator >= 0 ? serverKey.slice(0, separator) : "";
    const jobId = separator >= 0 ? serverKey.slice(separator + 1) : dispatch.server?.robloxJobId || null;
    return [
      {
        serverId: serverKey,
        placeId: toNumber(placeId),
        jobId: jobId || null,
        updatedAt: dispatch.lastUpdatedAt || dispatch.server?.heartbeatAt || new Date().toISOString(),
        players: normalizedPlayers,
      },
    ];
  }, [dispatch, normalizedPlayers, serverKey]);

  const selectedPlayer = useMemo(
    () => normalizedPlayers.find((player) => player.userId === selectedPlayerId) || null,
    [normalizedPlayers, selectedPlayerId],
  );

  const routeRunsLive = dispatch?.availability === "online" && !error;
  const routeRunShiftId = routeRunsLive ? shiftId : null;
  const routeRunServerId = routeRunsLive ? serverKey : null;
  const routeRunUserId = selectedPlayer?.userId ?? null;
  const routeRunContextKey =
    routeRunShiftId && routeRunServerId && routeRunUserId !== null
      ? `${routeRunShiftId}:${routeRunServerId}:${routeRunUserId}`
      : null;
  const currentRouteRunQuery = useCurrentRouteRun(
    routeRunShiftId,
    routeRunServerId,
    routeRunUserId,
  );
  const currentRouteRun = currentRouteRunQuery.data;
  const currentRunSelection = useMemo(
    () => resolveCurrentRunSelection(currentRouteRun),
    [currentRouteRun],
  );
  const isCurrentRouteRunActive =
    activeRouteRunId !== null &&
    currentRouteRun !== null &&
    currentRouteRun !== undefined &&
    currentRouteRun.id === activeRouteRunId;
  const selectedRouteRunQuery = useRouteRun(
    routeRunShiftId,
    routeRunServerId,
    routeRunUserId,
    activeRouteRunId,
    { enabled: activeRouteRunId !== null && !isCurrentRouteRunActive },
  );
  const selectedRouteRun = selectedRouteRunQuery.data;
  const activeRouteRunDetail = activeRouteRunId
    ? isCurrentRouteRunActive
      ? currentRouteRun
      : selectedRouteRun
    : null;
  const stopOverlayContext = useMemo<StopOverlayContext>(() => {
    if (activeRouteRunId !== null && activeRouteRunDetail) {
      return {
        mode: "run",
        routeCode: trimToNull(activeRouteRunDetail.route_code) || "",
        currentStop: trimToNull(activeRouteRunDetail.currentStop),
        nextStop: trimToNull(activeRouteRunDetail.nextStop),
        runId: activeRouteRunDetail.id,
      };
    }
    return {
      mode: "live",
      routeCode: trimToNull(selectedPlayer?.routeCode),
      currentStop: trimToNull(selectedPlayer?.currentStopCode),
      nextStop: trimToNull(selectedPlayer?.nextStop),
    };
  }, [activeRouteRunDetail, activeRouteRunId, selectedPlayer]);

  useEffect(() => {
    setActiveRouteRunId(null);
    setSelectedRouteRunId(null);
    defaultRunSelectionRef.current = null;
    previousCurrentRunIdRef.current = undefined;
  }, [routeRunContextKey]);

  useEffect(() => {
    if (!routeRunContextKey || !currentRouteRunQuery.isFetched || currentRouteRunQuery.error) return;
    if (defaultRunSelectionRef.current === routeRunContextKey) return;
    setActiveRouteRunId(currentRunSelection.activeRouteRunId);
    setSelectedRouteRunId(currentRunSelection.selectedRouteRunId);
    defaultRunSelectionRef.current = routeRunContextKey;
  }, [currentRouteRunQuery.error, currentRouteRunQuery.isFetched, currentRunSelection, routeRunContextKey]);

  useEffect(() => {
    if (!routeRunContextKey || !currentRouteRunQuery.isFetched || currentRouteRunQuery.error) return;
    const nextRunId = currentRunSelection.activeRouteRunId;
    const previousRunId = previousCurrentRunIdRef.current;
    previousCurrentRunIdRef.current = nextRunId;
    if (previousRunId === undefined || previousRunId === nextRunId) return;
    setActiveRouteRunId(nextRunId);
    setSelectedRouteRunId(currentRunSelection.selectedRouteRunId);
  }, [currentRouteRunQuery.error, currentRouteRunQuery.isFetched, currentRunSelection, routeRunContextKey]);

  const handleSelectRouteRun = useCallback((runId: string) => {
    setActiveRouteRunId(runId);
    setSelectedRouteRunId(runId);
  }, []);

  const handleBackToCurrentRun = useCallback(() => {
    setActiveRouteRunId(currentRunSelection.activeRouteRunId);
    setSelectedRouteRunId(currentRunSelection.selectedRouteRunId);
  }, [currentRunSelection]);

  const showBackToCurrentRun =
    selectedRouteRunId !== null &&
    (selectedRouteRunId !== currentRunSelection.selectedRouteRunId ||
      activeRouteRunId !== currentRunSelection.activeRouteRunId);

  useEffect(() => {
    const missingIds = normalizedPlayers
      .map((player) => player.userId)
      .filter((userId, index, all) => all.indexOf(userId) === index && avatarMap[userId] === undefined);
    if (missingIds.length === 0) return;
    let cancelled = false;
    void Promise.all(
      missingIds.map(async (userId) => {
        try {
          const response = await fetch(getAvatarProxyUrl(userId), {
            cache: "no-store",
            credentials: "include",
            headers: { accept: "application/json" },
          });
          if (!response.ok) return [userId, null] as const;
          const body = (await response.json()) as { imageUrl?: string | null };
          return [userId, body.imageUrl || null] as const;
        } catch {
          return [userId, null] as const;
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      const next: Record<number, string> = {};
      entries.forEach(([userId, url]) => {
        if (url) next[userId] = url;
      });
      if (Object.keys(next).length > 0) setAvatarMap((current) => ({ ...current, ...next }));
    });
    return () => {
      cancelled = true;
    };
  }, [avatarMap, normalizedPlayers]);

  const avatarUrl = useCallback(
    (userId: number) => avatarMap[userId] || getAvatarProxyUrl(userId),
    [avatarMap],
  );

  const selectPlayer = useCallback((userId: number, center = false) => {
    setSelectedPlayerId(userId);
    setSelectionKind("player");
    if (center) setCenterPlayerNonce((value) => value + 1);
  }, []);

  const selectStop = useCallback((stopName: string | null, center = true) => {
    setSelectedStopName(stopName);
    setSelectionKind(stopName ? "stop" : selectedPlayerId ? "player" : null);
    if (center && stopName) setCenterStopNonce((value) => value + 1);
  }, [selectedPlayerId]);

  const handleShiftEnded = useCallback(async () => {
    setDispatch((current) =>
      current
        ? {
            ...current,
            availability: "no_shift",
            shift: null,
            server: null,
            players: [],
            buses: [],
            counts: { players: 0, buses: 0 },
            lastUpdatedAt: null,
          }
        : current,
    );
    setToolsOpen(false);
    await onShiftEnded();
  }, [onShiftEnded]);

  if (accessDenied) {
    return <DispatcherAccessPage accountComplete onBack={onBack} onLogin={onAuthRequired} />;
  }
  if (loading && !dispatch) {
    return (
      <DispatchStateScreen
        eyebrow="NET Shifts"
        title="Connecting to dispatch"
        description="Checking the Lower Mystic shift server."
        loading
        onBack={onBack}
      />
    );
  }
  if (error && !dispatch) {
    return (
      <DispatchStateScreen
        eyebrow="Dispatcher unavailable"
        title="Unable to open dispatch"
        description={error}
        onBack={onBack}
      />
    );
  }
  if (!dispatch || dispatch.availability === "no_shift") {
    return (
      <DispatchStateScreen
        eyebrow="NET Shifts"
        title="No active shift"
        description="Dispatcher will unlock after a shift is started."
        onBack={onBack}
      />
    );
  }
  if (dispatch.availability === "starting") {
    return (
      <DispatchStateScreen
        eyebrow="Lower Mystic"
        title="Starting shift server"
        description="The Hub is preparing the reserved server. Dispatch opens after its first heartbeat."
        loading
        onBack={onBack}
      />
    );
  }

  const stale = dispatch.availability === "stale" || Boolean(error);
  const drawerTitle =
    panelMode === "servers"
      ? "Shift Server & Players"
      : panelMode === "player"
        ? "Live Player Menu"
        : panelMode === "buses"
          ? "Live Bus Menu"
          : panelMode === "route"
            ? "Route Map"
            : "Stop Select";

  const drawerContent = (
    <div key={panelMode} className={`left-panel-view left-panel-view--${panelMode}`}>
      {panelMode === "servers" ? (
        <div className="server-grid">
          <article className="server-card server-card-selected">
            <div className="server-header">
              <div>
                <p className="muted">Shift server</p>
                <h3>{SERVER_LABEL}</h3>
                <p className="muted small">Updated {formatRelativeTime(dispatch.lastUpdatedAt)}</p>
              </div>
              <div className="server-actions">
                <button
                  type="button"
                  className="view-map"
                  onClick={() => {
                    setPanelMode("servers");
                    setResetViewNonce((value) => value + 1);
                  }}
                >
                  View
                </button>
                <button type="button" className="view-map" onClick={() => setToolsOpen(true)}>
                  Tools
                </button>
                {dispatch.hubDeepLink ? (
                  <a className="join-button" href={dispatch.hubDeepLink}>
                    Join
                  </a>
                ) : (
                  <span className="muted small">Join unavailable</span>
                )}
              </div>
            </div>
            <div className="player-list">
              {normalizedPlayers.length > 0 ? (
                normalizedPlayers.map((player) => (
                  <PlayerRow
                    key={`${serverKey}-${player.userId}`}
                    player={player}
                    avatarUrl={avatarUrl}
                    selected={selectedPlayerId === player.userId}
                    compact={compactLists}
                    hideCurrentStop
                    onSelect={() => selectPlayer(player.userId)}
                    onUsernameClick={() => {
                      selectPlayer(player.userId);
                      setPanelMode("player");
                    }}
                  />
                ))
              ) : (
                <p className="muted">No players in this server.</p>
              )}
            </div>
          </article>
        </div>
      ) : panelMode === "player" ? (
        <LivePlayerMenu
          player={selectedPlayer}
          shiftId={routeRunShiftId}
          serverId={serverKey}
          serverLabel={SERVER_LABEL}
          avatarUrl={selectedPlayer ? avatarMap[selectedPlayer.userId] || null : null}
          selectedRouteRunId={selectedRouteRunId}
          showBackToCurrentRun={showBackToCurrentRun}
          onCenterOnMap={
            selectedPlayer
              ? () => {
                  selectPlayer(selectedPlayer.userId, true);
                }
              : undefined
          }
          onSelectRouteRun={handleSelectRouteRun}
          onBackToCurrentRun={handleBackToCurrentRun}
          onViewRoute={() => setPanelMode("route")}
          onClose={() => {
            setSelectedPlayerId(null);
            setSelectionKind(selectedStopName ? "stop" : null);
          }}
        />
      ) : panelMode === "route" ? (
        <RouteTimelineMenu
          player={selectedPlayer}
          onSelectStop={(stopName) => {
            selectStop(stopName, true);
            setPanelMode("stops");
          }}
        />
      ) : panelMode === "buses" ? (
        <LiveBusMenu
          servers={servers}
          buses={dispatch.buses}
          serverLabel={SERVER_LABEL}
          onSelectPlayer={(userId) => {
            selectPlayer(userId, true);
            setPanelMode("player");
          }}
        />
      ) : (
        <StopSelectMenu
          serverId={serverKey}
          selectedKind={selectionKind}
          selectedStopName={selectedStopName}
          players={normalizedPlayers}
          onSelectStop={(stopName, options) => selectStop(stopName, options?.centerMap !== false)}
          onSelectBus={({ userId }) => {
            selectPlayer(userId, true);
            setPanelMode("player");
          }}
        />
      )}
    </div>
  );

  const notifications = serverKey ? (
    <LiveNotificationsPanel
      serverId={serverKey}
      serverLabel={SERVER_LABEL}
      events={events}
      error={eventError}
      visible={notificationsVisible}
      collapsed={notificationsCollapsed}
      categories={categories}
      onToggleCollapsed={() => setNotificationsCollapsed((value) => !value)}
      onSelectPlayer={(userId) => {
        selectPlayer(userId, true);
        setPanelMode("player");
      }}
      onSelectStop={(stopName) => {
        selectStop(stopName, true);
        setPanelMode("stops");
      }}
    />
  ) : null;

  return (
    <MapShell
      className="production-dispatch-workspace"
      user={user}
      title="Operations Pulse"
      eyebrow="Shift Dispatch"
      liveLabel={stale ? "Reconnecting" : "Live"}
      showLiveDot
      showServerSelect={false}
      panelModeRow={<PanelModeRow mode={panelMode} setMode={setPanelMode} />}
      topRightStats={{
        playersOnline: stale ? "—" : dispatch.counts.players,
        shiftServer: stale ? "Stale" : "Online",
        lastUpdated: error ? "Error" : formatRelativeTime(dispatch.lastUpdatedAt),
      }}
      drawerTitle={drawerTitle}
      drawerOpen
      drawerContent={drawerContent}
      floatingBottomRight={notifications}
      modalContent={
        <>
          {stale ? (
            <div className="dispatch-stale-cover">
              <span className="dispatch-lifecycle__spinner" />
              <h2>Reconnecting to Lower Mystic</h2>
              <p>{error || "The server heartbeat is stale. Live controls are paused until telemetry returns."}</p>
            </div>
          ) : null}

          {settingsOpen ? (
            <DispatchSettingsOverlay
              user={user}
              theme={theme}
              compactLists={compactLists}
              notificationsVisible={notificationsVisible}
              categories={categories}
              isLoggingOut={isLoggingOut}
              onClose={() => setSettingsOpen(false)}
              onThemeToggle={onThemeToggle}
              onCompactChange={setCompactLists}
              onNotificationsChange={setNotificationsVisible}
              onCategoryChange={(category, value) =>
                setCategories((current) => ({ ...current, [category]: value }))
              }
              onAccountSettings={() => {
                setSettingsOpen(false);
                onAccountSettings();
              }}
              onLogout={() => {
                if (!isLoggingOut) void onLogout();
              }}
            />
          ) : null}
          {toolsOpen && dispatch.shift ? (
            <ServerToolsModal
              shiftId={dispatch.shift.id}
              onClose={() => setToolsOpen(false)}
              onEnded={handleShiftEnded}
            />
          ) : null}
        </>
      }
      onOpenSettings={() => setSettingsOpen(true)}
      onBack={onBack}
      onLogout={() => {
        if (!isLoggingOut) void onLogout();
      }}
    >
      <LiveMap
        servers={stale ? [] : servers}
        highlightedPlayerId={selectedPlayerId}
        selectedStopName={selectedStopName}
        activeRouteRunId={activeRouteRunId}
        currentRouteRun={currentRouteRun ?? null}
        selectedRouteRun={selectedRouteRun ?? null}
        stopOverlayContext={stopOverlayContext}
        onSelectPlayer={(value) => {
          const next = typeof value === "function" ? value(selectedPlayerId) : value;
          if (next === null) {
            setSelectedPlayerId(null);
            setSelectionKind(selectedStopName ? "stop" : null);
            return;
          }
          selectPlayer(next);
          setPanelMode("player");
        }}
        onSelectStop={(stopName) => {
          selectStop(stopName, false);
          if (stopName) setPanelMode("stops");
        }}
        followSelected
        centerOnPlayerRequest={selectedPlayerId ? { userId: selectedPlayerId, nonce: centerPlayerNonce } : null}
        centerOnStopRequest={selectedStopName ? { stopName: selectedStopName, nonce: centerStopNonce } : null}
        resetViewRequest={resetViewNonce}
        isFullscreen={isMapFullscreen}
        onToggleFullscreen={() => setIsMapFullscreen((value) => !value)}
        onExitFullscreen={() => setIsMapFullscreen(false)}
      />

    </MapShell>
  );
}
