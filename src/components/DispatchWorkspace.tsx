import { ChevronLeft, LocateFixed, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolveCurrentRunSelection } from "../api/routeRuns";
import type { AccountUser } from "../auth";
import type { Player, Server } from "../dashboard";
import { useCurrentRouteRun } from "../hooks/useCurrentRouteRun";
import { useRouteRun } from "../hooks/useRouteRun";
import LiveMap, { type StopOverlayContext } from "../LiveMap";
import { getFallbackOrderedStopsForRoute, normalizeStopNameKey } from "../map/routeStopOrdering";
import {
  assignShiftDispatchRoute,
  assignShiftTimetableTrip,
  getShiftDispatch,
  getShiftDispatchConversations,
  getShiftDispatchEvents,
  getShiftPlayerConversation,
  getShiftPlayerActions,
  markShiftConversationRead,
  runShiftPlayerAction,
  sendShiftConversationMessage,
  shiftsConfig,
  ShiftApiError,
  type ShiftBusCatalogVariant,
  type ShiftBusCatalogVehicle,
  type ShiftConversationMessage,
  type ShiftConversationSummary,
  type ShiftDispatchEvent,
  type ShiftDispatchState,
  type ShiftPlayerActionCommand,
  type ShiftPlayerActionRequest,
  type ShiftPlayerPresence,
  type ShiftRouteAssignment,
  type ShiftTimetableTrip,
} from "../shifts";
import { formatRelativeTime } from "../utils/relativeTime";
import PlayerRow from "../PlayerRow";
import DispatchSettingsOverlay from "./DispatchSettingsOverlay";
import ConversationsPanel from "./ConversationsPanel";
import LiveBusMenu from "./LiveBusMenu";
import LiveNotificationsPanel, { type DispatchNotificationCategory } from "./LiveNotificationsPanel";
import LivePlayerMenu from "./LivePlayerMenu";
import MapShell from "./MapShell";
import PanelModeRow, { type PanelMode } from "./PanelModeRow";
import {
  BusSpawnDialog,
  KickDialog,
  OperatorMessageDialog,
  PlayerActionsContextMenu,
  PlayerActionsPanel,
  type PlayerActionId,
} from "./PlayerActionsSurface";
import RouteTimelineMenu from "./RouteTimelineMenu";
import RouteAssignmentWorkspace from "./RouteAssignmentWorkspace";
import StopSelectMenu from "./StopSelectMenu";
import TimetableWorkspace, { type TimetableWorkspaceFocus } from "./TimetableWorkspace";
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
};

const SERVER_LABEL = "Lower Mystic";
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

function createConversationClientId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `dispatch-${Date.now()}-${Math.random().toString(36).slice(2)}`;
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
  const reporterStatus = player.status?.trim() || "";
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
    // The shift reporter's "present" value is roster presence, not a duty state.
    // Keep production Stop Select semantics by exposing it as unknown service status.
    status: reporterStatus.toLowerCase() === "present" ? "" : reporterStatus,
    joinedAt: player.joinedAt || "",
    conversationUnreadCount: Number(player.conversation?.unreadCount || 0),
    conversationHasUnreadAlert: Boolean(player.conversation?.hasUnreadAlert),
    timetable: player.timetable ?? null,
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

export function DispatchWorkspace({
  user,
  theme,
  isLoggingOut,
  onThemeToggle,
  onBack,
  onAuthRequired,
  onAccountSettings,
  onLogout,
}: DispatchWorkspaceProps) {
  const [dispatch, setDispatch] = useState<ShiftDispatchState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [panelMode, setPanelMode] = useState<PanelMode>("servers");
  const [workspacePage, setWorkspacePage] = useState<"dispatch" | "routes" | "timetables">("dispatch");
  const [timetableFocus, setTimetableFocus] = useState<TimetableWorkspaceFocus | null>(null);
  const [selectionKind, setSelectionKind] = useState<"player" | "stop" | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);
  const [selectedStopName, setSelectedStopName] = useState<string | null>(null);
  const [activeRouteRunId, setActiveRouteRunId] = useState<string | null>(null);
  const [selectedRouteRunId, setSelectedRouteRunId] = useState<string | null>(null);
  const [centerPlayerNonce, setCenterPlayerNonce] = useState(0);
  const [centerStopNonce, setCenterStopNonce] = useState(0);
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [compactLists, setCompactLists] = useState(() => readStoredBoolean(STORAGE.compact, false));
  const [notificationsVisible, setNotificationsVisible] = useState(() =>
    readStoredBoolean(STORAGE.notifications, true),
  );
  const [notificationsCollapsed, setNotificationsCollapsed] = useState(true);
  const [categories, setCategories] = useState<Record<DispatchNotificationCategory, boolean>>(readStoredCategories);
  const [events, setEvents] = useState<ShiftDispatchEvent[]>([]);
  const [eventError, setEventError] = useState<string | null>(null);
  const [avatarMap, setAvatarMap] = useState<Record<number, string>>({});
  const [actionContextMenu, setActionContextMenu] = useState<{
    userId: number;
    x: number;
    y: number;
  } | null>(null);
  const [actionHistory, setActionHistory] = useState<ShiftPlayerActionCommand[]>([]);
  const [actionHistoryLoading, setActionHistoryLoading] = useState(false);
  const [actionHistoryError, setActionHistoryError] = useState<string | null>(null);
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [kickDialog, setKickDialog] = useState<{ userId: number; custom: boolean } | null>(null);
  const [busDialog, setBusDialog] = useState<{ userId: number; forceReplace: boolean } | null>(null);
  const [messageDialog, setMessageDialog] = useState<{ userId: number; kind: "message" | "warning" } | null>(null);
  const [conversationSummaries, setConversationSummaries] = useState<ShiftConversationSummary[]>([]);
  const [selectedConversationOperatorId, setSelectedConversationOperatorId] = useState<number | null>(null);
  const [conversationMessages, setConversationMessages] = useState<ShiftConversationMessage[]>([]);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [conversationError, setConversationError] = useState<string | null>(null);
  const [conversationSending, setConversationSending] = useState(false);
  const afterEventIdRef = useRef(0);
  const eventShiftIdRef = useRef<string | null>(null);
  const defaultRunSelectionRef = useRef<string | null>(null);
  const previousCurrentRunIdRef = useRef<string | null | undefined>(undefined);
  const submittedActionBatchesRef = useRef(new Set<string>());
  const announcedActionResultsRef = useRef(new Set<string>());
  const conversationAfterIdRef = useRef(0);
  const conversationShiftIdRef = useRef<string | null>(null);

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
      setActionContextMenu(null);
      setKickDialog(null);
      setBusDialog(null);
      setMessageDialog(null);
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
    if (!dispatch?.conversations) return;
    setConversationSummaries(dispatch.conversations);
  }, [dispatch?.conversations]);

  useEffect(() => {
    if (!shiftId || dispatch?.availability !== "online") {
      setConversationSummaries([]);
      setConversationMessages([]);
      setSelectedConversationOperatorId(null);
      setConversationError(null);
      conversationAfterIdRef.current = 0;
      conversationShiftIdRef.current = null;
      return;
    }

    let cancelled = false;
    let running = false;
    if (conversationShiftIdRef.current !== shiftId) {
      conversationAfterIdRef.current = 0;
    }

    const run = async () => {
      if (running) return;
      running = true;
      const seedLatest = conversationShiftIdRef.current !== shiftId;
      try {
        const response = await getShiftDispatchConversations(shiftId, {
          afterId: conversationAfterIdRef.current,
          limit: 100,
          seedLatest,
        });
        if (cancelled) return;
        conversationShiftIdRef.current = shiftId;
        conversationAfterIdRef.current = response.nextAfterId;
        setConversationSummaries(response.conversations);
        setConversationError(null);
      } catch (nextError) {
        if (!cancelled) {
          setConversationError(nextError instanceof Error ? nextError.message : "Conversations are unavailable.");
        }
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
  const contextMenuPlayer = useMemo(
    () => normalizedPlayers.find((player) => player.userId === actionContextMenu?.userId) || null,
    [actionContextMenu?.userId, normalizedPlayers],
  );
  const kickDialogPlayer = useMemo(
    () => normalizedPlayers.find((player) => player.userId === kickDialog?.userId) || null,
    [kickDialog?.userId, normalizedPlayers],
  );
  const busDialogPlayer = useMemo(
    () => normalizedPlayers.find((player) => player.userId === busDialog?.userId) || null,
    [busDialog?.userId, normalizedPlayers],
  );
  const messageDialogPlayer = useMemo(
    () => normalizedPlayers.find((player) => player.userId === messageDialog?.userId) || null,
    [messageDialog?.userId, normalizedPlayers],
  );
  const selectedConversationPlayer = useMemo(
    () => normalizedPlayers.find((player) => player.userId === selectedConversationOperatorId) || null,
    [normalizedPlayers, selectedConversationOperatorId],
  );
  const conversationUnreadCount = useMemo(
    () => conversationSummaries.reduce((sum, summary) => sum + summary.unreadCount, 0),
    [conversationSummaries],
  );
  const hasConversationAlert = conversationSummaries.some(
    (summary) => summary.unreadCount > 0 && summary.hasUnreadAlert,
  );
  const actionPending = actionSubmitting || actionHistory.some(
    (command) => command.status === "pending" || command.status === "picked_up",
  );

  const loadConversation = useCallback(async (userId: number, quiet = false) => {
    if (!shiftId) return;
    if (!quiet) setConversationLoading(true);
    try {
      const response = await getShiftPlayerConversation(shiftId, userId, { limit: 100 });
      setConversationMessages(response.messages);
      setConversationError(null);
      if (response.summary) {
        setConversationSummaries((current) => {
          const next = current.filter((summary) => summary.operatorRobloxUserId !== userId);
          return [response.summary!, ...next].sort((left, right) =>
            Date.parse(right.updatedAt) - Date.parse(left.updatedAt),
          );
        });
        if (panelMode === "conversations" && response.summary.unreadCount > 0) {
          const latestId = response.messages.at(-1)?.id || null;
          await markShiftConversationRead(shiftId, userId, latestId);
          setConversationSummaries((current) => current.map((summary) =>
            summary.operatorRobloxUserId === userId
              ? { ...summary, unreadCount: 0, hasUnreadAlert: false, lastReadMessageId: latestId || summary.lastReadMessageId }
              : summary,
          ));
          void loadDispatch(false);
        }
      }
    } catch (nextError) {
      setConversationError(nextError instanceof Error ? nextError.message : "Conversation is unavailable.");
    } finally {
      if (!quiet) setConversationLoading(false);
    }
  }, [loadDispatch, panelMode, shiftId]);

  useEffect(() => {
    setConversationMessages([]);
    setConversationError(null);
  }, [selectedConversationOperatorId]);

  useEffect(() => {
    if (!selectedConversationOperatorId || !shiftId || dispatch?.availability !== "online") return;
    let cancelled = false;
    const run = async (quiet: boolean) => {
      if (!cancelled) await loadConversation(selectedConversationOperatorId, quiet);
    };
    void run(false);
    const interval = window.setInterval(() => void run(true), 1_200);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [dispatch?.availability, loadConversation, selectedConversationOperatorId, shiftId]);

  const loadActionHistory = useCallback(async (userId: number, quiet = false) => {
    if (!shiftId) return;
    if (!quiet) setActionHistoryLoading(true);
    try {
      const response = await getShiftPlayerActions(shiftId, userId, 20);
      setActionHistory(response.actions);
      setActionHistoryError(null);
    } catch (nextError) {
      setActionHistoryError(nextError instanceof Error ? nextError.message : "Action history is unavailable.");
    } finally {
      if (!quiet) setActionHistoryLoading(false);
    }
  }, [shiftId]);

  useEffect(() => {
    setActionHistory([]);
    setActionHistoryError(null);
  }, [selectedPlayerId]);

  useEffect(() => {
    if (!selectedPlayerId || !shiftId || dispatch?.availability !== "online") {
      setActionHistory([]);
      setActionHistoryError(null);
      setActionHistoryLoading(false);
      return;
    }
    let cancelled = false;
    const run = async (quiet: boolean) => {
      if (cancelled) return;
      await loadActionHistory(selectedPlayerId, quiet);
    };
    void run(false);
    const interval = window.setInterval(() => void run(true), actionPending ? 1_200 : 5_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [actionPending, dispatch?.availability, loadActionHistory, selectedPlayerId, shiftId]);

  useEffect(() => {
    const latest = actionHistory.find(
      (command) =>
        submittedActionBatchesRef.current.has(command.batchId) &&
        Boolean(command.acknowledgedAt) &&
        !announcedActionResultsRef.current.has(command.batchId),
    );
    if (
      !latest ||
      !latest.acknowledgedAt ||
      !submittedActionBatchesRef.current.has(latest.batchId) ||
      announcedActionResultsRef.current.has(latest.batchId)
    ) return;
    announcedActionResultsRef.current.add(latest.batchId);
    if (latest.status === "succeeded") {
      setActionNotice(latest.resultMessage || "Player action completed.");
    } else if (["failed", "expired", "skipped", "cancelled"].includes(latest.status)) {
      setActionNotice(latest.error || latest.resultMessage || "Player action failed.");
      if (latest.resultCode === "existing_vehicle_requires_confirmation") {
        setBusDialog({ userId: latest.targetRobloxUserId, forceReplace: true });
      }
    }
  }, [actionHistory]);

  useEffect(() => {
    if (!actionNotice) return;
    const timer = window.setTimeout(() => setActionNotice(null), 4_500);
    return () => window.clearTimeout(timer);
  }, [actionNotice]);

  useEffect(() => {
    if (actionContextMenu && !contextMenuPlayer) setActionContextMenu(null);
    if (kickDialog && !kickDialogPlayer) setKickDialog(null);
    if (busDialog && !busDialogPlayer) setBusDialog(null);
    if (messageDialog && !messageDialogPlayer) setMessageDialog(null);
  }, [actionContextMenu, busDialog, busDialogPlayer, contextMenuPlayer, kickDialog, kickDialogPlayer, messageDialog, messageDialogPlayer]);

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

  const openTimetable = useCallback((focus: { tripId?: string | number | null; blockId?: string | number | null }) => {
    setTimetableFocus((current) => ({
      tripId: focus.tripId ?? null,
      blockId: focus.blockId ?? null,
      nonce: (current?.nonce || 0) + 1,
    }));
    setWorkspacePage("timetables");
  }, []);

  const openConversation = useCallback((userId?: number | null) => {
    setWorkspacePage("dispatch");
    setPanelMode("conversations");
    setSelectedConversationOperatorId(userId || null);
    if (userId) selectPlayer(userId);
  }, [selectPlayer]);

  const sendConversation = useCallback(async (
    userId: number,
    kind: "message" | "warning",
    text: string,
    replyToMessageId?: number | null,
  ) => {
    if (!shiftId) throw new Error("The active shift is no longer available.");
    setConversationSending(true);
    setConversationError(null);
    try {
      const response = await sendShiftConversationMessage(shiftId, userId, {
        clientMessageId: createConversationClientId(),
        kind,
        text,
        replyToMessageId: replyToMessageId || null,
      });
      if (selectedConversationOperatorId === userId) {
        setConversationMessages((current) => [
          ...current.filter((message) => message.id !== response.message.id),
          response.message,
        ].sort((left, right) => left.id - right.id));
      }
      await loadConversation(userId, true);
      void loadDispatch(false);
    } finally {
      setConversationSending(false);
    }
  }, [loadConversation, loadDispatch, selectedConversationOperatorId, shiftId]);

  const retryConversationMessage = useCallback(async (message: ShiftConversationMessage) => {
    const userId = message.senderKind === "dispatcher"
      ? conversationSummaries.find((summary) => summary.id === message.conversationId)?.operatorRobloxUserId || selectedConversationOperatorId
      : selectedConversationOperatorId;
    if (!userId) throw new Error("Select the operator before retrying this message.");
    await sendConversation(
      userId,
      message.kind === "warning" ? "warning" : "message",
      message.text,
      message.replyToMessageId,
    );
  }, [conversationSummaries, selectedConversationOperatorId, sendConversation]);

  const openPlayerContextMenu = useCallback(
    (event: { preventDefault?: () => void; clientX: number; clientY: number }, userId: number) => {
      event.preventDefault?.();
      selectPlayer(userId);
      setActionContextMenu({ userId, x: event.clientX, y: event.clientY });
    },
    [selectPlayer],
  );

  const getActionDisabledReason = useCallback((action: PlayerActionId, userId: number) => {
    if (dispatch?.availability !== "online" || error) return "Live server connection required.";
    const target = normalizedPlayers.find((player) => player.userId === userId);
    if (!target) return "Player left the server.";
    if (Number(dispatch.actionContext?.actorRobloxUserId) === userId) return "You cannot use actions on yourself.";
    if (action === "message_operator" || action === "warn_operator") {
      if (!(target.team || target.role || "").toLowerCase().includes("bus operator")) return "Bus Operators only.";
      if (conversationSending) return "Wait for the current message to send.";
      return null;
    }
    if (actionPending) return "Wait for the current action to finish.";
    if (
      (action === "teleport_self_to_player" || action === "bring_player_to_self") &&
      dispatch.actionContext?.actorPresent !== true
    ) {
      return "Join Lower Mystic first.";
    }
    return null;
  }, [actionPending, conversationSending, dispatch?.actionContext?.actorPresent, dispatch?.actionContext?.actorRobloxUserId, dispatch?.availability, error, normalizedPlayers]);

  const submitPlayerAction = useCallback(async (userId: number, body: ShiftPlayerActionRequest) => {
    if (!shiftId) throw new Error("The active shift is no longer available.");
    setActionSubmitting(true);
    setActionHistoryError(null);
    try {
      const response = await runShiftPlayerAction(shiftId, userId, body);
      submittedActionBatchesRef.current.add(response.actionCommand.batchId);
      setActionHistory((current) => [
        response.actionCommand,
        ...current.filter((command) => command.batchId !== response.actionCommand.batchId),
      ].slice(0, 20));
      setActionNotice("Action queued for Lower Mystic.");
      return response.actionCommand;
    } finally {
      setActionSubmitting(false);
    }
  }, [shiftId]);

  const recoverPlayerRouteSystem = useCallback((userId: number, mode: "refresh" | "full_reset") => {
    const request: ShiftPlayerActionRequest = mode === "full_reset"
      ? { action: "recover_route_system", mode, confirmReset: true }
      : { action: "recover_route_system", mode };
    void submitPlayerAction(userId, request)
      .then(() => setActionNotice(mode === "full_reset" ? "Full route-system reset queued and added to the audit history." : "Destination and route UI refresh queued."))
      .catch((nextError) => setActionNotice(nextError instanceof Error ? nextError.message : "Route-system recovery failed."));
  }, [submitPlayerAction]);

  const handleActionIntent = useCallback((action: PlayerActionId, userId: number) => {
    if (getActionDisabledReason(action, userId)) return;
    if (action === "message_operator" || action === "warn_operator") {
      setMessageDialog({ userId, kind: action === "warn_operator" ? "warning" : "message" });
      setActionContextMenu(null);
      return;
    }
    if (action === "spawn_bus") {
      setBusDialog({ userId, forceReplace: false });
      return;
    }
    if (action === "kick" || action === "kick_with_reason") {
      setKickDialog({ userId, custom: action === "kick_with_reason" });
      return;
    }
    const request: ShiftPlayerActionRequest = action === "team_bus_operator"
      ? { action: "set_team", team: "Bus Operator" }
      : action === "team_passenger"
        ? { action: "set_team", team: "Passenger" }
        : action === "team_transit_police"
          ? { action: "set_team", team: "Transit Police" }
          : { action };
    void submitPlayerAction(userId, request).catch((nextError) => {
      setActionNotice(nextError instanceof Error ? nextError.message : "Player action failed.");
    });
  }, [getActionDisabledReason, submitPlayerAction]);

  const confirmKick = useCallback((reason?: string) => {
    const dialog = kickDialog;
    if (!dialog) return;
    void submitPlayerAction(dialog.userId, reason ? { action: "kick", reason } : { action: "kick" })
      .then(() => setKickDialog(null))
      .catch((nextError) => {
        setActionNotice(nextError instanceof Error ? nextError.message : "Kick failed.");
      });
  }, [kickDialog, submitPlayerAction]);

  const confirmOperatorMessage = useCallback((text: string) => {
    const dialog = messageDialog;
    if (!dialog) return;
    void sendConversation(dialog.userId, dialog.kind, text)
      .then(() => {
        setMessageDialog(null);
        setActionNotice(dialog.kind === "warning" ? "Warning sent to operator." : "Message sent to operator.");
      })
      .catch((nextError) => {
        setActionNotice(nextError instanceof Error ? nextError.message : "Message could not be sent.");
      });
  }, [messageDialog, sendConversation]);

  const spawnBusForPlayer = useCallback((
    vehicle: ShiftBusCatalogVehicle,
    variant: ShiftBusCatalogVariant,
    replaceExisting: boolean,
  ) => {
    const dialog = busDialog;
    if (!dialog) return;
    void submitPlayerAction(dialog.userId, {
      action: "spawn_bus",
      vehicleName: vehicle.vehicleName,
      variantName: variant.variantName,
      replaceExisting,
    })
      .then(() => setBusDialog(null))
      .catch((nextError) => {
        if (nextError instanceof ShiftApiError && nextError.code === "existing_vehicle_requires_confirmation") {
          setBusDialog({ userId: dialog.userId, forceReplace: true });
        }
        setActionNotice(nextError instanceof Error ? nextError.message : "Bus spawn failed.");
      });
  }, [busDialog, submitPlayerAction]);

  const openPlayerFromRoutes = useCallback((userId: number) => {
    setWorkspacePage("dispatch");
    setPanelMode("player");
    selectPlayer(userId, true);
  }, [selectPlayer]);

  const assignRoute = useCallback(async (userId: number, routeCode: string): Promise<ShiftRouteAssignment> => {
    if (!shiftId) throw new Error("The active shift is no longer available.");
    const presence = players.find((player) => Number(player.robloxUserId) === userId);
    const response = await assignShiftDispatchRoute(shiftId, userId, routeCode, {
      scheduledTripId: presence?.timetable?.tripId != null ? String(presence.timetable.tripId) : null,
      blockId: presence?.timetable?.blockId,
      expectedDepartureAt: presence?.timetable?.scheduledDepartureAt,
    });
    void loadDispatch(false);
    return response.assignment;
  }, [loadDispatch, players, shiftId]);

  const assignScheduledTrip = useCallback(async (userId: number, trip: ShiftTimetableTrip): Promise<ShiftRouteAssignment> => {
    if (!shiftId) throw new Error("The active shift is no longer available.");
    await assignShiftTimetableTrip(shiftId, trip.id, {
      robloxUserId: userId,
      version: trip.version,
      note: "Assigned from the Routes roster.",
    });
    await loadDispatch(false);
    return {
      batchId: `timetable-${trip.id}-${Date.now()}`,
      status: "pending",
      robloxUserId: userId,
      routeCode: trip.routeCode,
      issuedAt: new Date().toISOString(),
    };
  }, [loadDispatch, shiftId]);

  const selectStop = useCallback((stopName: string | null, center = true) => {
    setSelectedStopName(stopName);
    if (stopName) {
      setSelectedPlayerId(null);
      setActiveRouteRunId(null);
      setSelectedRouteRunId(null);
      setSelectionKind("stop");
      if (center) setCenterStopNonce((value) => value + 1);
      return;
    }
    setSelectionKind(selectedPlayerId ? "player" : null);
  }, [selectedPlayerId]);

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
            : panelMode === "conversations"
              ? "Conversations"
            : panelMode === "actions"
              ? "Actions"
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
                    summaryOnly
                    onSelect={() => selectPlayer(player.userId)}
                    onUsernameClick={() => {
                      selectPlayer(player.userId);
                      setPanelMode("player");
                    }}
                    onContextMenu={(event) => openPlayerContextMenu(event, player.userId)}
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
          onPlayerContextMenu={openPlayerContextMenu}
          conversationUnreadCount={selectedPlayer?.conversationUnreadCount || 0}
          conversationHasUnreadAlert={Boolean(selectedPlayer?.conversationHasUnreadAlert)}
          onOpenConversation={() => selectedPlayer && openConversation(selectedPlayer.userId)}
          onOpenTimetable={openTimetable}
        />
      ) : panelMode === "route" ? (
        <RouteTimelineMenu
          shiftId={shiftId}
          stale={stale}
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
          onPlayerContextMenu={openPlayerContextMenu}
        />
      ) : panelMode === "conversations" ? (
        <ConversationsPanel
          summaries={conversationSummaries}
          selectedOperatorId={selectedConversationOperatorId}
          selectedPlayer={selectedConversationPlayer}
          messages={conversationMessages}
          loading={conversationLoading}
          error={conversationError}
          sending={conversationSending}
          actorRobloxUserId={dispatch.actionContext?.actorRobloxUserId || null}
          avatarUrl={avatarUrl}
          onSelectOperator={(userId) => {
            setSelectedConversationOperatorId(userId);
            selectPlayer(userId);
          }}
          onShowInbox={() => setSelectedConversationOperatorId(null)}
          onSend={sendConversation}
          onRetry={retryConversationMessage}
        />
      ) : panelMode === "actions" ? (
        <PlayerActionsPanel
          player={selectedPlayer}
          avatarUrl={selectedPlayer ? avatarUrl(selectedPlayer.userId) : null}
          history={actionHistory}
          historyLoading={actionHistoryLoading}
          historyError={actionHistoryError}
          pending={actionPending}
          disabledReason={(action) => selectedPlayer ? getActionDisabledReason(action, selectedPlayer.userId) : "Select a player."}
          onAction={(action) => selectedPlayer && handleActionIntent(action, selectedPlayer.userId)}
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
          onPlayerContextMenu={openPlayerContextMenu}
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
      activePage={workspacePage}
      onPageChange={setWorkspacePage}
      panelModeRow={workspacePage === "dispatch" ? (
        <PanelModeRow
          mode={panelMode}
          setMode={setPanelMode}
          conversationUnreadCount={conversationUnreadCount}
          hasConversationAlert={hasConversationAlert}
        />
      ) : null}
      topRightStats={{
        playersOnline: stale ? "—" : dispatch.counts.players,
        lastUpdated: error ? "Error" : formatRelativeTime(dispatch.lastUpdatedAt),
      }}
      drawerTitle={drawerTitle}
      drawerOpen={workspacePage === "dispatch"}
      drawerContent={drawerContent}
      floatingBottomRight={workspacePage === "dispatch" ? notifications : null}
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

          {actionNotice ? (
            <div className="dispatch-action-notice" role="status">{actionNotice}</div>
          ) : null}

          {actionContextMenu && contextMenuPlayer ? (
            <PlayerActionsContextMenu
              player={contextMenuPlayer}
              x={actionContextMenu.x}
              y={actionContextMenu.y}
              pending={actionPending}
              disabledReason={(action) => getActionDisabledReason(action, contextMenuPlayer.userId)}
              onAction={(action) => handleActionIntent(action, contextMenuPlayer.userId)}
              onClose={() => setActionContextMenu(null)}
            />
          ) : null}

          {kickDialog && kickDialogPlayer ? (
            <KickDialog
              player={kickDialogPlayer}
              custom={kickDialog.custom}
              pending={actionSubmitting}
              onCancel={() => !actionSubmitting && setKickDialog(null)}
              onConfirm={confirmKick}
            />
          ) : null}

          {messageDialog && messageDialogPlayer ? (
            <OperatorMessageDialog
              player={messageDialogPlayer}
              kind={messageDialog.kind}
              pending={conversationSending}
              onCancel={() => !conversationSending && setMessageDialog(null)}
              onSend={confirmOperatorMessage}
            />
          ) : null}

          {busDialog && busDialogPlayer ? (
            <BusSpawnDialog
              player={busDialogPlayer}
              catalog={dispatch.busCatalog || []}
              pending={actionSubmitting}
              forceReplaceConfirmation={busDialog.forceReplace}
              onCancel={() => !actionSubmitting && setBusDialog(null)}
              onSpawn={spawnBusForPlayer}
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
      {workspacePage === "routes" ? (
        <RouteAssignmentWorkspace
          shiftId={shiftId || ""}
          players={normalizedPlayers}
          presence={players}
          scheduledRoutes={dispatch.shift?.routes || []}
          avatarUrl={avatarUrl}
          disabled={stale}
          onAssign={assignRoute}
          onAssignScheduledTrip={assignScheduledTrip}
          onOpenPlayer={openPlayerFromRoutes}
          onOpenTimetable={openTimetable}
          onPlayerContextMenu={openPlayerContextMenu}
        />
      ) : workspacePage === "timetables" ? (
        <TimetableWorkspace
          shiftId={shiftId || ""}
          serverKey={serverKey}
          stale={stale}
          players={normalizedPlayers}
          presence={players}
          avatarUrl={avatarUrl}
          onOpenPlayer={openPlayerFromRoutes}
          onAuthRequired={onAuthRequired}
          focus={timetableFocus}
          recoveryPending={actionPending}
          onRecoverRoute={recoverPlayerRouteSystem}
        />
      ) : (
      <LiveMap
        shiftId={shiftId}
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
        onPlayerContextMenu={({ userId, clientX, clientY }) =>
          openPlayerContextMenu({ clientX, clientY, preventDefault: () => undefined }, userId)
        }
        onSelectStop={(stopName) => {
          selectStop(stopName, false);
          if (stopName) setPanelMode("stops");
        }}
        followSelected
        centerOnPlayerRequest={selectedPlayerId ? { userId: selectedPlayerId, nonce: centerPlayerNonce } : null}
        centerOnStopRequest={selectedStopName ? { stopName: selectedStopName, nonce: centerStopNonce } : null}
        isFullscreen={isMapFullscreen}
        onToggleFullscreen={() => setIsMapFullscreen((value) => !value)}
        onExitFullscreen={() => setIsMapFullscreen(false)}
      />
      )}

    </MapShell>
  );
}
