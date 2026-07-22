import {
  ArrowLeft,
  BusFront,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock3,
  Gauge,
  LoaderCircle,
  Map as MapIcon,
  MessageCircle,
  Navigation,
  Route,
  Send,
  Siren,
  WalletCards,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import type { AccountUser } from "../auth";
import { buildRouteProgressFromLiveData } from "../routeProgress/routeProgress";
import {
  getCurrentOperatorConversation,
  getCurrentOperatorRouteRun,
  getCurrentOperatorState,
  markCurrentOperatorConversationRead,
  sendCurrentOperatorConversationMessage,
  shiftsConfig,
  ShiftApiError,
  type ShiftConversationMessage,
  type ShiftOperatorRouteRun,
  type ShiftOperatorRouteRunPoint,
  type ShiftOperatorState,
  type ShiftOperatorStateEnvelope,
  type ShiftTimetableStopTime,
  type ShiftTimetableTrip,
} from "../shifts";
import { useAccountTimeZone } from "../TimezoneContext";
import { formatTimeInZone, getTimeZoneContextLabel } from "../timezone";
import { getBusImageSrc, prettifyBusName } from "../utils/busImages";
import {
  formatDeviation,
  formatDurationSeconds,
  formatLocalDateTime,
  formatLocalTime,
  normalizeTimingState,
  secondsUntil,
  timingStateLabel,
  tripStatusLabel,
} from "../utils/timetable";
import { AccountMenu } from "./AccountMenu";
import { Avatar } from "./Avatar";
import OperatorConversation from "./OperatorConversation";
import RouteProgressRing from "./RouteProgressRing";
import "./OperatorWorkspace.css";

const OperatorRouteMap = lazy(() => import("./OperatorRouteMap"));

type OperatorTab = "operate" | "timetable" | "messages";

type OperatorWorkspaceProps = {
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

type OperatorNotice = {
  id: number;
  kind: "message" | "alert";
  title: string;
  text: string;
};

const tabs: Array<{ id: OperatorTab; label: string }> = [
  { id: "operate", label: "Operate" },
  { id: "timetable", label: "Timetable" },
  { id: "messages", label: "Messages" },
];

function toNumber(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function avatarProxy(userId: number) {
  return `${shiftsConfig.shiftsApiUrl}/proxy/avatar/${encodeURIComponent(userId)}`;
}

function mergeMessages(current: ShiftConversationMessage[], incoming: ShiftConversationMessage[]) {
  const byId = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => byId.set(message.id, message));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

function mergePoints(current: ShiftOperatorRouteRunPoint[], incoming: ShiftOperatorRouteRunPoint[]) {
  const byId = new Map(current.map((point) => [point.id, point]));
  incoming.forEach((point) => byId.set(point.id, point));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

function formatCountdown(seconds: number | null) {
  if (seconds === null) return "N/A";
  const absolute = Math.abs(seconds);
  const clock = formatDurationSeconds(absolute);
  return seconds >= 0 ? `in ${clock}` : `${clock} ago`;
}

function routeMode(data: ShiftOperatorStateEnvelope) {
  if (data.operatorState === "free_drive" || data.presence?.freedriveEnabled) return "Free Drive";
  const status = data.timetable?.currentTrip?.status;
  return status ? tripStatusLabel(status) : data.presence?.routeCode ? "Service" : "Waiting";
}

function currentTrip(data: ShiftOperatorStateEnvelope | null) {
  return data?.timetable?.currentTrip ?? null;
}

function currentStop(data: ShiftOperatorStateEnvelope | null) {
  const trip = currentTrip(data);
  return data?.presence?.currentStopCode || trip?.currentStop || data?.presence?.timetable?.currentStop || null;
}

function nextStop(data: ShiftOperatorStateEnvelope | null) {
  const trip = currentTrip(data);
  return trip?.nextStop || data?.presence?.timetable?.nextStop || null;
}

export function canPollOperatorTrail(data: ShiftOperatorStateEnvelope | null, stateError: string | null) {
  if (!data || stateError || data.availability !== "online" || data.presence?.team !== "Bus Operator") return false;
  return data.operatorState === "active_trip" || data.operatorState === "recovery" || data.operatorState === "free_drive";
}

function normalizeStopName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function applicableHold(trip: ShiftTimetableTrip | null, stop: string | null) {
  if (!trip?.holdUntil) return null;
  // A fresh live stop is more trustworthy than the timetable's last stored sequence.
  // Returning here on a mismatch prevents a stale sequence from retaining a hold
  // after the operator has already moved to the following stop.
  if (trip.holdAtStop && stop) {
    return normalizeStopName(trip.holdAtStop) === normalizeStopName(stop) ? trip.holdUntil : null;
  }
  if (trip.holdStopSequence != null && trip.currentStopSequence != null) {
    return trip.holdStopSequence === trip.currentStopSequence ? trip.holdUntil : null;
  }
  return trip.status === "scheduled" || trip.status === "reserved" || trip.status === "overdue"
    ? trip.holdUntil
    : null;
}

export function stateCopy(
  state: ShiftOperatorState,
  data: ShiftOperatorStateEnvelope,
  now: number,
) {
  const trip = currentTrip(data);
  const stop = currentStop(data);
  const next = nextStop(data);
  const holdUntil = applicableHold(trip, stop);
  const holdIsActive = Boolean(holdUntil && (secondsUntil(holdUntil, now) ?? 0) > 0);
  const holdStop = trip?.holdAtStop || stop || trip?.origin || "Current stop";
  const recoveryUntil = trip?.recoveryEndsAt || trip?.recoveryUntil || data.presence?.timetable?.recoveryEndsAt || data.presence?.timetable?.recoveryUntil || null;
  const nextStopScheduled = trip?.nextStopScheduledAt || data.presence?.timetable?.nextStopScheduledAt || null;
  const nextTimepoint = trip?.nextTimepoint || data.presence?.timetable?.nextTimepoint || null;
  const nextTimepointScheduled = trip?.nextTimepointScheduledAt || data.presence?.timetable?.nextTimepointScheduledAt || null;
  const nextActionTitle = next || nextTimepoint || stop || "Await instructions";
  const scheduled = next ? nextStopScheduled : nextTimepoint ? nextTimepointScheduled : trip?.scheduledDepartureAt || null;
  const eta = trip?.etaAt || data.presence?.timetable?.etaAt || null;
  const deviation = trip?.deviationSeconds ?? data.presence?.timetable?.deviationSeconds ?? null;
  const timingState = trip?.timingState ?? data.presence?.timetable?.timingState ?? "no_data";

  const base = {
    eyebrow: "Next action",
    title: nextActionTitle,
    instruction: "Remain available for Dispatch.",
    scheduled,
    eta,
    deviation,
    timingState,
    countdownTarget: scheduled,
    action: null as "join" | "messages" | null,
  };

  if (data.availability === "starting") {
    return {
      ...base,
      title: "Lower Mystic is preparing",
      instruction: "The shift server is starting. You may open the Hub now; live operator tools will connect after its first fresh heartbeat.",
      scheduled: null,
      eta: null,
      deviation: null,
      timingState: "no_data",
      countdownTarget: null,
      action: "join" as const,
    };
  }

  switch (state) {
    case "not_present":
      return { ...base, title: "Join Lower Mystic", instruction: "Enter through the Shift Hub so your operator status can be confirmed.", scheduled: null, eta: null, deviation: null, timingState: "no_data", countdownTarget: null, action: "join" as const };
    case "wrong_team":
      return { ...base, title: "Bus Operator team required", instruction: "Ask a supervisor to team you as Bus Operator before beginning service.", action: "messages" as const };
    case "waiting_for_bus":
      return { ...base, title: "Wait for a bus", instruction: "Dispatch has not assigned a vehicle. Contact Dispatch if you need assistance.", action: "messages" as const };
    case "waiting_for_seat":
      return { ...base, title: "Enter the driver seat", instruction: "Route controls become ready after you are seated in your assigned bus." };
    case "waiting_for_service":
      return { ...base, title: "Service has not started", instruction: "Remain ready in your bus. Dispatch will start the published timetable." };
    case "waiting_for_dispatch":
      return { ...base, title: "Dispatcher must select route", instruction: "Remain seated and ready while Dispatch assigns your block or route." };
    case "assignment_pending":
      return { ...base, title: "Applying route assignment", instruction: "Keep your current bus and driver seat while Lower Mystic verifies the route." };
    case "assignment_failed":
      return { ...base, title: "Route assignment failed", instruction: data.routeAssignment?.failureMessage || data.routeAssignment?.latestCommand?.failureMessage || "Contact Dispatch to retry the assignment.", action: "messages" as const };
    case "scheduled_trip":
      return holdIsActive
        ? { ...base, title: holdStop, instruction: `HOLD until ${formatLocalTime(holdUntil)}.`, scheduled: holdUntil, countdownTarget: holdUntil }
        : { ...base, title: trip?.origin || stop || "Origin departure", instruction: "Prepare to depart at the scheduled time.", scheduled: trip?.scheduledDepartureAt || scheduled, countdownTarget: trip?.scheduledDepartureAt || scheduled };
    case "recovery":
      return { ...base, title: "Terminal recovery", instruction: recoveryUntil ? `Remain at the terminal until ${formatLocalTime(recoveryUntil)}.` : "Remain at the terminal until the following trip is ready.", scheduled: recoveryUntil, countdownTarget: recoveryUntil };
    case "free_drive":
      return { ...base, title: stop || "Continue Free Drive", instruction: "Operate safely. Free Drive has no timetable adherence.", scheduled: null, eta: null, deviation: null, timingState: "no_data", countdownTarget: null };
    case "active_trip":
    default:
      return holdIsActive
        ? { ...base, title: holdStop, instruction: `HOLD until ${formatLocalTime(holdUntil)}. Hold instructions are advisory.`, scheduled: holdUntil, countdownTarget: holdUntil }
        : { ...base, title: nextActionTitle || "Continue route", instruction: "Continue to the next scheduled stop when safe.", scheduled, countdownTarget: scheduled };
  }
}

function BusVisual({ value, label, source }: { value: string | null; label: string; source?: string | null }) {
  const [failed, setFailed] = useState(false);
  const resolvedSource = source || getBusImageSrc(value);
  useEffect(() => setFailed(false), [resolvedSource]);
  return resolvedSource && !failed ? <img src={resolvedSource} alt={label} onError={() => setFailed(true)} /> : <span className="operator-assignment__bus-fallback"><BusFront /><small>Bus preview unavailable</small></span>;
}

function DataValue({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return <div className="operator-data-value"><span>{icon}{label}</span><strong>{value}</strong></div>;
}

export function TripSummary({ trip, label, onOpenTimetable }: { trip: ShiftTimetableTrip | null; label: string; onOpenTimetable?: () => void }) {
  if (!trip) return <div className="operator-following-trip"><span>{label}</span><strong>No following trip assigned</strong><p>Dispatch will publish the next movement when available.</p></div>;
  if (!onOpenTimetable) return <div className="operator-following-trip"><span>{label}</span><strong>Route {trip.routeCode} · {formatLocalTime(trip.scheduledDepartureAt)}</strong><p>{trip.origin || "Origin"} → {trip.destination || "Destination"}</p></div>;
  return <button type="button" className="operator-following-trip is-actionable" onClick={onOpenTimetable}><span>{label}</span><strong>Route {trip.routeCode} · {formatLocalTime(trip.scheduledDepartureAt)}</strong><p>{trip.origin || "Origin"} → {trip.destination || "Destination"}</p><ChevronRight aria-hidden="true" /></button>;
}

function StopRow({ stop, current, next, eta }: { stop: ShiftTimetableStopTime; current: boolean; next: boolean; eta?: string | null }) {
  const deviation = stop.deviationSeconds;
  const timing = normalizeTimingState(stop.timingState);
  return (
    <li className={`operator-stop-row${current ? " is-current" : ""}${next ? " is-next" : ""}`}>
      <span className="operator-stop-row__sequence">{stop.stopSequence + 1}</span>
      <div className="operator-stop-row__identity"><strong>{stop.stopName}</strong><small>{stop.isTimepoint ? "Timepoint" : "Scheduled stop"}{current ? " · Current" : next ? " · Next" : ""}</small></div>
      <div><span>Scheduled A / D</span><strong>A {formatLocalTime(stop.scheduledArrivalAt)} · D {formatLocalTime(stop.scheduledDepartureAt)}</strong></div>
      <div><span>Actual A / D</span><strong>A {formatLocalTime(stop.actualArrivalAt)} · D {formatLocalTime(stop.actualDepartureAt)}</strong></div>
      <div><span>Dwell</span><strong>{formatDurationSeconds(stop.dwellSeconds)}</strong></div>
      <div><span>ETA estimate</span><strong>{next && eta ? formatLocalTime(eta) : "—"}</strong></div>
      <div className={`operator-timing is-${timing}`}><span>{timingStateLabel(timing)}</span><strong>{formatDeviation(deviation)}</strong></div>
    </li>
  );
}

export function OperatorWorkspace({
  user,
  theme,
  isLoggingOut,
  onThemeToggle,
  onBack,
  onAuthRequired,
  onAccountSettings,
  onLogout,
  onShiftEnded,
}: OperatorWorkspaceProps) {
  const operatorRobloxUserId = Number(user.robloxUserId || 0);
  const { timeZone, label: timeZoneLabel, abbreviation } = useAccountTimeZone();
  const [tab, setTab] = useState<OperatorTab>("operate");
  const [data, setData] = useState<ShiftOperatorStateEnvelope | null>(null);
  const [loading, setLoading] = useState(true);
  const [stateError, setStateError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [messages, setMessages] = useState<ShiftConversationMessage[]>([]);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [conversationError, setConversationError] = useState<string | null>(null);
  const [conversationHasMore, setConversationHasMore] = useState(false);
  const [sending, setSending] = useState(false);
  const [routeRun, setRouteRun] = useState<ShiftOperatorRouteRun | null>(null);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [notice, setNotice] = useState<OperatorNotice | null>(null);
  const afterMessageIdRef = useRef(0);
  const afterPointIdRef = useRef<number | undefined>(undefined);
  const lastReadMessageIdRef = useRef(0);
  const initialConversationLoadedRef = useRef(false);
  const conversationPollInFlightRef = useRef(false);
  const trailPollInFlightRef = useRef(false);
  const endedHandledRef = useRef(false);

  const loadState = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    try {
      const response = await getCurrentOperatorState();
      setData(response);
      setStateError(null);
      if ((response.availability === "no_shift" || response.availability === "scheduled") && !endedHandledRef.current) {
        endedHandledRef.current = true;
        await onShiftEnded();
      }
    } catch (error) {
      if (error instanceof ShiftApiError && error.status === 401) onAuthRequired();
      setStateError(error instanceof Error ? error.message : "Operator service could not be reached.");
    } finally {
      if (initial) setLoading(false);
    }
  }, [onAuthRequired, onShiftEnded]);

  useEffect(() => {
    void loadState(true);
    const interval = window.setInterval(() => void loadState(), 5_000);
    return () => window.clearInterval(interval);
  }, [loadState]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, []);

  const loadConversation = useCallback(async (initial = false) => {
    if (conversationPollInFlightRef.current) return;
    conversationPollInFlightRef.current = true;
    if (initial) setConversationLoading(true);
    try {
      const startedAtId = afterMessageIdRef.current;
      let incoming: ShiftConversationMessage[] = [];
      let newestCursor = startedAtId;
      let historyHasMore = false;
      let pages = 0;

      do {
        const response = await getCurrentOperatorConversation({
          afterId: initial ? undefined : newestCursor,
          limit: 60,
        });
        const page = response.messages || [];
        incoming = mergeMessages(incoming, page);
        const pageCursor = response.nextAfterId ?? page.at(-1)?.id ?? newestCursor;
        const advanced = pageCursor > newestCursor;
        newestCursor = Math.max(newestCursor, pageCursor);
        pages += 1;

        if (initial) {
          historyHasMore = Boolean(response.hasMore);
          break;
        }
        if (!response.hasMore || !advanced || pages >= 8) break;
      } while (true);

      const newestIncoming = [...incoming].reverse().find((message) => message.senderKind === "dispatcher");
      if (initialConversationLoadedRef.current && newestIncoming && newestIncoming.id > startedAtId) {
        setNotice({
          id: newestIncoming.id,
          kind: newestIncoming.kind === "warning" || newestIncoming.kind === "alert" ? "alert" : "message",
          title: newestIncoming.kind === "warning" ? "Warning from Dispatch" : "Message from Dispatch",
          text: newestIncoming.text,
        });
      }
      setMessages((current) => mergeMessages(initial ? [] : current, incoming));
      if (initial) setConversationHasMore(historyHasMore);
      afterMessageIdRef.current = Math.max(afterMessageIdRef.current, newestCursor, incoming.at(-1)?.id ?? 0);
      initialConversationLoadedRef.current = true;
      setConversationError(null);
    } catch (error) {
      setConversationError(error instanceof Error ? error.message : "Conversation could not be loaded.");
    } finally {
      conversationPollInFlightRef.current = false;
      if (initial) setConversationLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!data?.shift?.id) return;
    afterMessageIdRef.current = 0;
    initialConversationLoadedRef.current = false;
    void loadConversation(true);
    const interval = window.setInterval(() => void loadConversation(), 1_200);
    return () => window.clearInterval(interval);
  }, [data?.shift?.id, loadConversation]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 7_000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    if (tab !== "messages" || messages.length === 0) return;
    const latest = messages.at(-1)!.id;
    if (latest <= lastReadMessageIdRef.current) return;
    lastReadMessageIdRef.current = latest;
    void markCurrentOperatorConversationRead(latest).then(() => void loadState()).catch(() => {
      lastReadMessageIdRef.current = 0;
    });
  }, [loadState, messages, tab]);

  const pollTrail = useCallback(async () => {
    if (trailPollInFlightRef.current) return;
    trailPollInFlightRef.current = true;
    try {
      let pages = 0;
      let cursor = afterPointIdRef.current;
      do {
        const response = await getCurrentOperatorRouteRun(cursor);
        const nextRun = response.run;
        if (!nextRun) {
          setRouteRun(null);
          afterPointIdRef.current = undefined;
          return;
        }
        setRouteRun((current) => {
          const replace = response.reset || !current || String(current.id) !== String(nextRun.id) || cursor === undefined;
          return { ...nextRun, points: replace ? nextRun.points : mergePoints(current.points, nextRun.points) };
        });
        cursor = response.nextAfterPointId;
        afterPointIdRef.current = cursor;
        pages += 1;
        if (!response.hasMore || pages >= 8) break;
      } while (true);
    } catch {
      // Preserve the last verified trail. The main operator-state poll owns auth
      // and reconnect handling, so a transient trail failure must remain quiet.
    } finally {
      trailPollInFlightRef.current = false;
    }
  }, []);

  const trailEligible = canPollOperatorTrail(data, stateError);
  const hasRouteCapableOperator = Boolean(
    data?.presence?.team === "Bus Operator"
    && (data.operatorState === "active_trip" || data.operatorState === "recovery" || data.operatorState === "free_drive"),
  );
  useEffect(() => {
    if (tab !== "operate" || !trailEligible) {
      afterPointIdRef.current = undefined;
      if (!hasRouteCapableOperator) setRouteRun(null);
      return;
    }
    afterPointIdRef.current = undefined;
    void pollTrail();
    const interval = window.setInterval(() => void pollTrail(), 3_000);
    return () => window.clearInterval(interval);
  }, [data?.presence?.robloxUserId, data?.server?.serverKey, hasRouteCapableOperator, pollTrail, tab, trailEligible]);

  const trip = currentTrip(data);
  const stop = currentStop(data);
  const next = nextStop(data);
  const freeDrive = data?.operatorState === "free_drive" || Boolean(data?.presence?.freedriveEnabled);
  const progress = useMemo(() => buildRouteProgressFromLiveData({
    orderedStops: trip?.stops?.map((item) => item.stopName) || null,
    routeCode: data?.presence?.routeCode || trip?.routeCode || null,
    currentStop: stop,
    nextStop: next,
  }), [data?.presence?.routeCode, next, stop, trip?.routeCode, trip?.stops]);
  const nextAction = data ? stateCopy(data.operatorState, data, now) : null;
  const countdown = nextAction ? secondsUntil(nextAction.countdownTarget, now) : null;
  const displayBus = data?.bus?.vehicleType || data?.presence?.bus || data?.bus?.vehicleName || null;
  const busName = prettifyBusName(displayBus) || displayBus || "Waiting for bus";
  const vehicleId = data?.bus?.vehicleId || data?.presence?.vehicle || "N/A";
  const canSend = Boolean(data?.availability === "online" && !stateError && data.presence && data.presence.team === "Bus Operator");
  const unreadCount = tab === "messages" ? 0 : data?.conversation?.unreadCount || 0;
  const messageAvatar = useCallback((userId: number) => userId === operatorRobloxUserId && user.avatarUrl ? user.avatarUrl : avatarProxy(userId), [operatorRobloxUserId, user.avatarUrl]);

  const sendMessage = useCallback(async (input: {
    kind: "message" | "alert";
    text: string;
    replyToMessageId?: number | null;
    clientMessageId?: string;
  }) => {
    setSending(true);
    setConversationError(null);
    try {
      const response = await sendCurrentOperatorConversationMessage({
        clientMessageId: input.clientMessageId || crypto.randomUUID(),
        kind: input.kind,
        text: input.text,
        replyToMessageId: input.replyToMessageId ?? null,
      });
      setMessages((current) => mergeMessages(current, [response.message]));
      afterMessageIdRef.current = Math.max(afterMessageIdRef.current, response.message.id);
    } catch (error) {
      setConversationError(error instanceof Error ? error.message : "Message could not be sent.");
      throw error;
    } finally {
      setSending(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    const oldestId = messages[0]?.id;
    if (!oldestId || historyLoading) return;
    setHistoryLoading(true);
    try {
      const response = await getCurrentOperatorConversation({ beforeId: oldestId, limit: 60 });
      setMessages((current) => mergeMessages(response.messages || [], current));
      setConversationHasMore(Boolean(response.hasMore));
    } catch (error) {
      setConversationError(error instanceof Error ? error.message : "Earlier messages could not be loaded.");
    } finally {
      setHistoryLoading(false);
    }
  }, [historyLoading, messages]);

  const changeTab = (nextTab: OperatorTab) => {
    setTab(nextTab);
    if (nextTab === "messages") setNotice(null);
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const offset = event.key === "ArrowRight" ? 1 : -1;
    const nextIndex = (index + offset + tabs.length) % tabs.length;
    changeTab(tabs[nextIndex].id);
    document.getElementById(`operator-tab-${tabs[nextIndex].id}`)?.focus();
  };

  if (loading && !data) {
    return <div className="operator-workspace operator-workspace__loading"><LoaderCircle className="is-spinning" /><strong>Preparing your operator workspace</strong><span>Loading your shift, assignment, timetable, and messages.</span></div>;
  }

  if (!data) {
    return <div className="operator-workspace operator-workspace__loading"><CircleAlert /><strong>Operator service unavailable</strong><span>{stateError || "Try again in a moment."}</span><button type="button" onClick={() => void loadState(true)}>Retry</button><button type="button" onClick={onBack}>Back to roles</button></div>;
  }

  const clock = formatTimeInZone(now, timeZone, true);
  const heartbeatStale = data.availability === "stale" || Boolean(stateError);
  const following = data.timetable?.followingTrip && "routeCode" in data.timetable.followingTrip
    ? data.timetable.followingTrip as ShiftTimetableTrip
    : null;
  const liveStopIndex = trip?.stops?.findIndex((item) => {
    if (!stop) return false;
    const normalizedLiveStop = normalizeStopName(stop);
    return normalizeStopName(item.stopName) === normalizedLiveStop
      || Boolean(item.stopCode && normalizeStopName(item.stopCode) === normalizedLiveStop);
  }) ?? -1;
  const currentStopSequence = liveStopIndex >= 0
    ? trip?.stops?.[liveStopIndex]?.stopSequence ?? -1
    : trip?.currentStopSequence ?? data.presence?.timetable?.currentStopSequence ?? -1;
  const nextStopSequence = liveStopIndex >= 0
    ? trip?.stops?.[liveStopIndex + 1]?.stopSequence ?? -1
    : currentStopSequence + 1;
  const history = data.timetable?.history || [];
  const historyCounts = {
    completed: history.filter((item) => item.status === "completed").length,
    missed: history.filter((item) => item.status === "missed").length,
    incomplete: history.filter((item) => item.status === "incomplete").length,
  };

  return (
    <div className={`operator-workspace operator-workspace--${theme}`}>
      <header className="operator-header">
        <div className="operator-header__brand">
          <button type="button" onClick={onBack} aria-label="Back to roles"><ArrowLeft /></button>
          <div><span>NET Shift Operations</span><strong>Operator Console</strong></div>
        </div>
        <nav role="tablist" aria-label="Operator workspace">
          {tabs.map((item, index) => <button id={`operator-tab-${item.id}`} role="tab" aria-selected={tab === item.id} tabIndex={tab === item.id ? 0 : -1} className={tab === item.id ? "is-active" : ""} key={item.id} type="button" onClick={() => changeTab(item.id)} onKeyDown={(event) => onTabKeyDown(event, index)}>{item.label}{item.id === "messages" && unreadCount ? <b>{unreadCount > 99 ? "99+" : unreadCount}</b> : null}</button>)}
        </nav>
        <div className="operator-header__status">
          <div className="operator-clock"><span>{timeZoneLabel} · {abbreviation}</span><strong>{clock}</strong></div>
          <span className={`operator-live-chip${heartbeatStale ? " is-stale" : ""}`}><i />{heartbeatStale ? "Reconnecting" : data.availability === "online" ? "Live" : "Starting"}</span>
          <AccountMenu user={user} theme={theme} isLoggingOut={isLoggingOut} onThemeToggle={onThemeToggle} onSettings={onAccountSettings} onLogout={async () => { await onLogout(); }} />
        </div>
      </header>

      <main className="operator-main" role="tabpanel" aria-labelledby={`operator-tab-${tab}`}>
        {tab === "operate" ? (
          <div className="operator-operate operator-view-enter">
            <section className="operator-assignment" aria-label="Current assignment">
              <div className="operator-assignment__media"><BusVisual value={displayBus} label={busName} source={data.bus?.imageUrl} /><span>{busName}</span></div>
              <div className="operator-assignment__identity"><span>Current assignment</span><h1>{freeDrive ? "Free Drive" : trip ? `Route ${trip.routeCode}` : data.presence?.routeCode ? `Route ${data.presence.routeCode}` : "Awaiting route"}</h1><p>{freeDrive ? "Unscheduled operation" : trip ? `${trip.origin || "Origin"} → ${trip.destination || "Destination"}` : "Dispatcher must select route"}</p></div>
              <div className="operator-assignment__facts"><span><small>Bus</small><strong>{busName}</strong></span><span><small>Vehicle</small><strong>{vehicleId}</strong></span><button type="button" className="operator-assignment__schedule" disabled={!trip} onClick={() => trip && changeTab("timetable")}><small>Block / trip</small><strong>{trip?.blockPublicId || trip?.blockId || "N/A"} · {trip?.publicId || trip?.id || "N/A"}</strong>{trip ? <em>View timetable <ChevronRight /></em> : null}</button><span><small>State</small><strong>{routeMode(data)}</strong></span></div>
              {!freeDrive ? <RouteProgressRing snapshot={progress} size={82} strokeWidth={8} label="Route completion" /> : <div className="operator-assignment__free"><Navigation /><strong>Free Drive</strong><span>No schedule completion</span></div>}
            </section>

            <div className="operator-operate__layout">
              <section className="operator-next-action" key={`${data.operatorState}:${nextAction?.title || ""}`}>
                <header><span>{nextAction?.eyebrow}</span><div className={`operator-timing-badge is-${normalizeTimingState(nextAction?.timingState)}`}>{timingStateLabel(nextAction?.timingState)}{nextAction?.deviation != null ? ` · ${formatDeviation(nextAction.deviation)}` : ""}</div></header>
                <div className="operator-next-action__icon"><Navigation /></div>
                <h2>{nextAction?.title}</h2>
                <p>{nextAction?.instruction}</p>
                <div className="operator-next-action__timing"><span><small>Scheduled</small><strong>{formatLocalTime(nextAction?.scheduled)}</strong></span><span><small>ETA</small><strong>{formatLocalTime(nextAction?.eta)}</strong></span><span><small>Countdown</small><strong>{formatCountdown(countdown)}</strong></span></div>
                {nextAction?.action === "join" && data.hubDeepLink ? <a href={data.hubDeepLink}>Join Lower Mystic <ChevronRight /></a> : null}
                {nextAction?.action === "messages" ? <button type="button" onClick={() => changeTab("messages")}>Message Dispatch <Send /></button> : null}
              </section>

              <section className={`operator-map-region${mapExpanded ? " is-expanded" : ""}`}>
                <header className="operator-section-heading"><div><span>Your service</span><h2>Route map</h2></div><button type="button" onClick={() => setMapExpanded((value) => !value)}><MapIcon />{mapExpanded ? "Collapse" : "Show map"}<ChevronDown /></button></header>
                {data.presence ? <Suspense fallback={<div className="operator-map-loading"><LoaderCircle className="is-spinning" /> Loading map…</div>}><OperatorRouteMap userId={operatorRobloxUserId} serverKey={data.server?.serverKey || null} presence={data.presence} trip={trip} routeRun={routeRun} stale={heartbeatStale} /></Suspense> : <div className="operator-map-loading"><MapIcon /><span>Your map appears after you join Lower Mystic.</span></div>}
              </section>

              <section className="operator-telemetry">
                <header className="operator-section-heading"><div><span>Vehicle telemetry</span><h2>Live status</h2></div><p>Updated {data.presence?.updatedAt ? formatLocalTime(data.presence.updatedAt, true) : "N/A"}</p></header>
                <div className="operator-telemetry__grid">
                  <DataValue label="Speed" value={data.presence?.speedMph != null ? `${Math.round(data.presence.speedMph)} mph` : "N/A"} icon={<Gauge />} />
                  <DataValue label="Miles" value={data.presence?.miles != null ? `${Number(data.presence.miles).toFixed(2)} mi` : "N/A"} icon={<Route />} />
                  <DataValue label="Cash" value={data.presence?.cash != null ? `$${Math.round(data.presence.cash).toLocaleString()}` : "N/A"} icon={<WalletCards />} />
                  <DataValue label="Stops served" value={data.presence?.stopsServed != null ? String(data.presence.stopsServed) : "N/A"} icon={<Navigation />} />
                  <DataValue label="Route ready" value={data.presence?.routeAssignmentReady == null ? "N/A" : data.presence.routeAssignmentReady ? "Ready" : "Not ready"} icon={<BusFront />} />
                  <DataValue label="Freshness" value={heartbeatStale ? "Stale" : data.server?.heartbeatAgeSeconds != null ? `${data.server.heartbeatAgeSeconds}s` : "Live"} icon={<Clock3 />} />
                </div>
              </section>

              <section className={`operator-message-preview${data.conversation?.hasUnreadAlert ? " is-alert" : ""}`}>
                <header className="operator-section-heading"><div><span>Dispatch</span><h2>Latest message</h2></div>{data.conversation?.unreadCount ? <b>{data.conversation.unreadCount} unread</b> : null}</header>
                {data.conversation?.lastMessage ? <button type="button" onClick={() => changeTab("messages")}><Avatar src={messageAvatar(data.conversation.lastMessage.senderRobloxUserId)} alt="" /><span><strong>{data.conversation.lastMessage.senderKind === "dispatcher" ? "🦺 " : ""}{data.conversation.lastMessage.senderDisplayName || data.conversation.lastMessage.senderUsername || "Dispatch"}</strong><p>{data.conversation.lastMessage.text}</p></span><ChevronRight /></button> : <p>No messages from Dispatch.</p>}
              </section>
              <TripSummary trip={following} label="Following trip" onOpenTimetable={() => changeTab("timetable")} />
            </div>
          </div>
        ) : null}

        {tab === "timetable" ? (
          <div className="operator-timetable operator-view-enter">
            <header className="operator-page-heading"><div><span>Self service schedule</span><h1>My timetable</h1><p>{getTimeZoneContextLabel(timeZone, new Date(now))} · ETA is estimated; schedule adherence is confirmed separately.</p></div><div className="operator-history-summary"><span><strong>{historyCounts.completed}</strong>Completed</span><span><strong>{historyCounts.missed}</strong>Missed</span><span><strong>{historyCounts.incomplete}</strong>Incomplete</span></div></header>
            {trip ? <>
              <section className="operator-timetable__summary"><div><span>Active trip</span><h2>Route {trip.routeCode}</h2><p>{trip.origin || "Origin"} → {trip.destination || "Destination"}</p></div><div><span>Departure</span><strong>{formatLocalTime(trip.scheduledDepartureAt)}</strong><small>{formatLocalDateTime(trip.scheduledDepartureAt)}</small></div><div><span>Block / run</span><strong>{trip.blockPublicId || trip.blockId || "N/A"}</strong><small>{trip.publicId || trip.id}</small></div><div className={`operator-timing is-${normalizeTimingState(trip.timingState)}`}><span>{timingStateLabel(trip.timingState)}</span><strong>{formatDeviation(trip.deviationSeconds)}</strong><small>Confirmed adherence</small></div></section>
              <section className="operator-stop-list"><header className="operator-section-heading"><div><span>Ordered route</span><h2>Scheduled and actual stops</h2></div><p>{trip.stops?.length || 0} stops · ETA is an estimate</p></header><ol>{trip.stops?.map((item) => <StopRow key={`${item.stopSequence}:${item.stopName}`} stop={item} current={item.stopSequence === currentStopSequence} next={item.stopSequence === nextStopSequence} eta={trip.etaAt} />) || null}</ol></section>
            </> : <section className="operator-timetable__empty"><CalendarClock /><h2>No active timetable trip</h2><p>{data.operatorState === "free_drive" ? "Free Drive is not measured against a timetable." : "Dispatch has not assigned a scheduled trip yet."}</p></section>}
            <div className="operator-timetable__lower"><TripSummary trip={following} label="Following trip" /><section className="operator-history"><header className="operator-section-heading"><div><span>Current shift</span><h2>Trip history</h2></div></header>{history.length ? <div>{history.map((item) => <article key={item.id}><span className={`is-${item.status}`}>{tripStatusLabel(item.status)}</span><strong>Route {item.routeCode}</strong><p>{item.origin || "Origin"} → {item.destination || "Destination"}</p><time>{formatLocalTime(item.actualDepartureAt || item.scheduledDepartureAt)} · {formatDeviation(item.deviationSeconds)}</time></article>)}</div> : <p>No completed, missed, or incomplete trips this shift.</p>}</section></div>
          </div>
        ) : null}

        {tab === "messages" ? <div className="operator-messages operator-view-enter"><OperatorConversation messages={messages} operatorRobloxUserId={operatorRobloxUserId} loading={conversationLoading} loadingHistory={historyLoading} hasMore={conversationHasMore} error={conversationError} sending={sending} canSend={canSend} avatarUrl={messageAvatar} onLoadHistory={() => void loadHistory()} onSend={sendMessage} onRetry={async (message) => sendMessage({ kind: message.kind === "alert" ? "alert" : "message", text: message.text, replyToMessageId: message.replyToMessageId, clientMessageId: message.clientMessageId })} /></div> : null}
      </main>

      {heartbeatStale ? <div className="operator-reconnect" role="status"><LoaderCircle className="is-spinning" /><span><strong>Reconnecting to Lower Mystic</strong><small>Last-known operator data is frozen. Messages remain readable.</small></span></div> : null}
      {notice ? <button type="button" className={`operator-notice${notice.kind === "alert" ? " is-alert" : ""}`} onClick={() => changeTab("messages")}>{notice.kind === "alert" ? <Siren /> : <MessageCircle />}<span><strong>{notice.title}</strong><small>{notice.text}</small></span><ChevronRight /></button> : null}
    </div>
  );
}

export default OperatorWorkspace;
