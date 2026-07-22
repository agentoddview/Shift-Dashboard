import { BusFront, CalendarClock, Check, ChevronDown, Clock3, LoaderCircle, Route, RotateCcw, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { MouseEvent } from "react";
import type { Player } from "../dashboard";
import { buildRouteProgressFromLiveData } from "../routeProgress/routeProgress";
import type {
  ShiftDispatchTimetable,
  ShiftAvailableRoute,
  ShiftPlayerPresence,
  ShiftRouteAssignment,
  ShiftTimetableTrip,
} from "../shifts";
import { getShiftDispatchTimetable, LOWER_MYSTIC_TIMETABLE_ROUTE_CODES } from "../shifts";
import { getBusImageSrc, prettifyBusName } from "../utils/busImages";
import { Avatar } from "./Avatar";
import RouteProgressRing from "./RouteProgressRing";
import { formatDeviation, formatLocalTime, timingStateLabel } from "../utils/timetable";
import "./RouteAssignmentWorkspace.css";

type RouteAssignmentWorkspaceProps = {
  shiftId: string;
  players: Player[];
  presence: ShiftPlayerPresence[];
  scheduledRoutes: string[];
  avatarUrl: (userId: number) => string;
  disabled?: boolean;
  onAssign: (userId: number, routeCode: string) => Promise<ShiftRouteAssignment>;
  onAssignScheduledTrip: (userId: number, trip: ShiftTimetableTrip) => Promise<ShiftRouteAssignment>;
  onOpenPlayer: (userId: number) => void;
  onOpenTimetable?: (focus: { tripId?: string | number | null; blockId?: string | null }) => void;
  onPlayerContextMenu?: (event: MouseEvent<HTMLElement>, userId: number) => void;
};

type AssignmentGroup = "needs" | "waiting" | "active";

const PENDING_STATUSES = new Set(["pending", "picked_up"]);
const UNSTARTED_TIMETABLE_STATUSES = new Set(["scheduled", "reserved", "overdue", "extra", "suspended"]);
const APPROVED_RAW_ROUTE_CODES = new Set<string>([...LOWER_MYSTIC_TIMETABLE_ROUTE_CODES, "FD"]);

const normalizeRouteCode = (value: unknown) => String(value ?? "").trim().toUpperCase();

const isBusOperator = (player: ShiftPlayerPresence) =>
  [player.role, player.team]
    .filter(Boolean)
    .some((value) => String(value).toLowerCase().includes("bus operator"));

const groupForPlayer = (player: ShiftPlayerPresence): AssignmentGroup => {
  if (!player.vehicle || !player.bus || player.routeAssignmentReady !== true) return "waiting";
  if (player.awaitingRouteAssignment === true || !normalizeRouteCode(player.routeCode)) return "needs";
  return "active";
};

const matchesScheduledRoute = (routeCode: string, scheduledRoutes: string[]) => {
  const code = normalizeRouteCode(routeCode);
  return scheduledRoutes.some((scheduled) => {
    const normalized = normalizeRouteCode(scheduled);
    return code === normalized || (code.length === 4 && code.slice(0, -1) === normalized);
  });
};

const routeTitle = (route: ShiftAvailableRoute) => {
  if (normalizeRouteCode(route.code) === "FD") return "Free Drive";
  const label = route.label?.trim();
  const direction = route.direction?.trim();
  return [label && label !== route.code ? label : `Route ${route.code}`, direction].filter(Boolean).join(" · ");
};

const statusPresentation = (assignment: ShiftRouteAssignment | null | undefined) => {
  if (!assignment) return null;
  if (assignment.status === "pending") return { tone: "pending", label: "Queued", icon: Clock3 };
  if (assignment.status === "picked_up") return { tone: "pending", label: "Applying in game", icon: Clock3 };
  if (assignment.status === "succeeded") return { tone: "success", label: "Applied", icon: Check };
  if (assignment.status === "expired") return { tone: "error", label: "Expired · Retry", icon: RotateCcw };
  if (assignment.status === "failed" || assignment.status === "skipped") {
    return { tone: "error", label: "Failed · Retry", icon: TriangleAlert };
  }
  return { tone: "muted", label: "Cancelled", icon: TriangleAlert };
};

function RoutePicker({
  routes,
  scheduledRoutes,
  selected,
  open,
  disabled,
  onOpenChange,
  onSelect,
}: {
  routes: ShiftAvailableRoute[];
  scheduledRoutes: string[];
  selected: string;
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (routeCode: string) => void;
}) {
  const scheduled = routes.filter(
    (route) => normalizeRouteCode(route.code) !== "FD" && matchesScheduledRoute(route.code, scheduledRoutes),
  );
  const other = routes.filter(
    (route) => normalizeRouteCode(route.code) !== "FD" && !matchesScheduledRoute(route.code, scheduledRoutes),
  );
  const freeDrive = routes.find((route) => normalizeRouteCode(route.code) === "FD") || null;
  const selectedRoute = routes.find((route) => normalizeRouteCode(route.code) === selected) || null;

  const renderOption = (route: ShiftAvailableRoute, emphasized = false) => (
    <button
      type="button"
      className={`route-picker__option${emphasized ? " route-picker__option--scheduled" : ""}`}
      key={route.code}
      onClick={() => {
        onSelect(normalizeRouteCode(route.code));
        onOpenChange(false);
      }}
    >
      <span>{routeTitle(route)}</span>
      {route.description ? <small>{route.description}</small> : null}
    </button>
  );

  return (
    <div className="route-picker">
      <button
        type="button"
        className="route-picker__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled || routes.length === 0}
        onClick={() => onOpenChange(!open)}
      >
        <span>{selectedRoute ? routeTitle(selectedRoute) : routes.length ? "Select route" : "No compatible routes"}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open ? (
        <div className="route-picker__menu" role="listbox">
          {scheduled.length ? (
            <section>
              <p className="route-picker__section route-picker__section--scheduled">Selected for this shift</p>
              {scheduled.map((route) => renderOption(route, true))}
            </section>
          ) : null}
          {other.length ? (
            <section>
              <p className="route-picker__section">Other compatible routes</p>
              {other.map((route) => renderOption(route))}
            </section>
          ) : null}
          {freeDrive ? (
            <section>
              <p className="route-picker__section">Non-service</p>
              {renderOption(freeDrive)}
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

type ScheduledTripChoice = {
  trip: ShiftTimetableTrip;
  priority: "needs" | "upcoming";
};

function ScheduledTripPicker({
  choices,
  selectedTripId,
  open,
  disabled,
  onOpenChange,
  onSelect,
}: {
  choices: ScheduledTripChoice[];
  selectedTripId: string;
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (trip: ShiftTimetableTrip) => void;
}) {
  const selected = choices.find(({ trip }) => String(trip.id) === selectedTripId)?.trip || null;
  const renderChoice = ({ trip }: ScheduledTripChoice) => (
    <button
      type="button"
      className="scheduled-trip-picker__option"
      key={trip.id}
      role="option"
      aria-selected={String(trip.id) === selectedTripId}
      onClick={() => {
        onSelect(trip);
        onOpenChange(false);
      }}
    >
      <span><strong>Route {trip.routeCode}</strong><small>{trip.direction || "Service"}</small><time>{formatLocalTime(trip.scheduledDepartureAt)}</time></span>
      <span>{trip.origin || "Origin"} → {trip.destination || "Destination"}</span>
      <small>Block {trip.blockPublicId || trip.blockId || "N/A"} · {trip.publicId || `Trip ${trip.id}`}</small>
    </button>
  );
  const needs = choices.filter((choice) => choice.priority === "needs");
  const upcoming = choices.filter((choice) => choice.priority === "upcoming");
  return (
    <div className="scheduled-trip-picker">
      <button type="button" className="route-picker__trigger" aria-haspopup="listbox" aria-expanded={open} disabled={disabled || choices.length === 0} onClick={() => onOpenChange(!open)}>
        <span>{selected ? `Route ${selected.routeCode} · ${formatLocalTime(selected.scheduledDepartureAt)} · ${selected.blockPublicId || selected.blockId}` : choices.length ? "Select scheduled block" : "No compatible unstarted blocks"}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open ? <div className="scheduled-trip-picker__menu" role="listbox">
        {needs.length ? <section><p className="route-picker__section route-picker__section--scheduled">Needs Operator</p>{needs.map(renderChoice)}</section> : null}
        {upcoming.length ? <section><p className="route-picker__section">Upcoming blocks</p>{upcoming.map(renderChoice)}</section> : null}
      </div> : null}
    </div>
  );
}

export default function RouteAssignmentWorkspace({
  shiftId,
  players,
  presence,
  scheduledRoutes,
  avatarUrl,
  disabled = false,
  onAssign,
  onAssignScheduledTrip,
  onOpenPlayer,
  onOpenTimetable,
  onPlayerContextMenu,
}: RouteAssignmentWorkspaceProps) {
  const [selections, setSelections] = useState<Record<number, string>>({});
  const [selectedTripIds, setSelectedTripIds] = useState<Record<number, string>>({});
  const [openPickerId, setOpenPickerId] = useState<number | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [localAssignments, setLocalAssignments] = useState<Record<number, ShiftRouteAssignment>>({});
  const [localErrors, setLocalErrors] = useState<Record<number, string>>({});
  const [timetable, setTimetable] = useState<ShiftDispatchTimetable | null>(null);
  const [timetableLoading, setTimetableLoading] = useState(true);
  const [timetableError, setTimetableError] = useState<string | null>(null);

  const loadTimetable = useCallback(async () => {
    if (!shiftId) return;
    try {
      const next = await getShiftDispatchTimetable(shiftId);
      setTimetable(next);
      setTimetableError(null);
    } catch (error) {
      setTimetableError(error instanceof Error ? error.message : "Timetable assignments could not be loaded.");
    } finally {
      setTimetableLoading(false);
    }
  }, [shiftId]);

  useEffect(() => {
    void loadTimetable();
    const interval = window.setInterval(() => void loadTimetable(), 5_000);
    return () => window.clearInterval(interval);
  }, [loadTimetable]);

  useEffect(() => {
    setLocalAssignments((current) => {
      const next = { ...current };
      for (const item of presence) {
        const userId = Number(item.robloxUserId);
        if (userId > 0 && item.routeAssignment) next[userId] = item.routeAssignment;
      }
      return next;
    });
  }, [presence]);

  const rows = useMemo(() => {
    const normalizedById = new Map(players.map((player) => [player.userId, player]));
    return presence
      .filter(isBusOperator)
      .map((item) => ({ item, player: normalizedById.get(Number(item.robloxUserId)) || null }))
      .filter((entry): entry is { item: ShiftPlayerPresence; player: Player } => Boolean(entry.player));
  }, [players, presence]);

  const grouped = useMemo(
    () => ({
      needs: rows.filter(({ item }) => groupForPlayer(item) === "needs"),
      waiting: rows.filter(({ item }) => groupForPlayer(item) === "waiting"),
      active: rows.filter(({ item }) => groupForPlayer(item) === "active"),
    }),
    [rows],
  );

  const hasScheduledTimetable = timetable?.service.status === "published" || timetable?.service.status === "active";
  const rawRouteFallback = Boolean(timetable && !hasScheduledTimetable);
  const needsTripIds = useMemo(() => new Set((timetable?.groups.needsOperator || []).map(String)), [timetable?.groups.needsOperator]);
  const upcomingTripIds = useMemo(() => new Set((timetable?.groups.upcoming || []).map(String)), [timetable?.groups.upcoming]);

  const tripChoicesFor = useCallback((item: ShiftPlayerPresence): ScheduledTripChoice[] => {
    if (!hasScheduledTimetable || !timetable) return [];
    const userId = Number(item.robloxUserId);
    const availableRoutes = new Set(
      (item.availableRoutes || [])
        .map((route) => normalizeRouteCode(route.code))
        .filter((route) => route !== "FD"),
    );
    const candidates = timetable.trips
      .filter((trip) => UNSTARTED_TIMETABLE_STATUSES.has(String(trip.status)))
      .filter((trip) => (LOWER_MYSTIC_TIMETABLE_ROUTE_CODES as readonly string[]).includes(String(trip.routeCode)))
      .filter((trip) => !trip.operatorRobloxUserId || Number(trip.operatorRobloxUserId) === userId)
      .filter((trip) => availableRoutes.size === 0 || availableRoutes.has(normalizeRouteCode(trip.routeCode)))
      .sort((left, right) => {
        const leftNeeds = needsTripIds.has(String(left.id)) ? 0 : upcomingTripIds.has(String(left.id)) ? 1 : 2;
        const rightNeeds = needsTripIds.has(String(right.id)) ? 0 : upcomingTripIds.has(String(right.id)) ? 1 : 2;
        return leftNeeds - rightNeeds || Date.parse(left.scheduledDepartureAt) - Date.parse(right.scheduledDepartureAt);
      });
    const byBlock = new Map<string, ShiftTimetableTrip>();
    for (const trip of candidates) {
      const blockKey = String(trip.blockDatabaseId || trip.blockId || `trip:${trip.id}`);
      if (!byBlock.has(blockKey)) byBlock.set(blockKey, trip);
    }
    return Array.from(byBlock.values()).map((trip) => ({
      trip,
      priority: needsTripIds.has(String(trip.id)) || !trip.operatorRobloxUserId ? "needs" : "upcoming",
    }));
  }, [hasScheduledTimetable, needsTripIds, timetable, upcomingTripIds]);

  const applyAssignment = async (userId: number, selectedTrip: ShiftTimetableTrip | null) => {
    const routeCode = selections[userId];
    if (!selectedTrip && !routeCode) return;
    setConfirmingId(null);
    setLocalErrors((current) => ({ ...current, [userId]: "" }));
    const optimistic: ShiftRouteAssignment = {
      batchId: `pending-${userId}`,
      status: "pending",
      robloxUserId: userId,
      routeCode: selectedTrip?.routeCode || routeCode,
    };
    setLocalAssignments((current) => ({ ...current, [userId]: optimistic }));
    try {
      const assignment = selectedTrip
        ? await onAssignScheduledTrip(userId, selectedTrip)
        : await onAssign(userId, routeCode);
      setLocalAssignments((current) => ({ ...current, [userId]: assignment }));
      if (selectedTrip) await loadTimetable();
    } catch (error) {
      setLocalAssignments((current) => {
        const next = { ...current };
        delete next[userId];
        return next;
      });
      setLocalErrors((current) => ({
        ...current,
        [userId]: error instanceof Error ? error.message : "Route assignment failed. Try again.",
      }));
    }
  };

  const sections: Array<{
    key: AssignmentGroup;
    title: string;
    description: string;
    rows: typeof rows;
  }> = [
    { key: "needs", title: hasScheduledTimetable ? "Needs block assignment" : "Needs route assignment", description: hasScheduledTimetable ? "Operators available for an unstarted scheduled block." : "Seated operators waiting for dispatch.", rows: grouped.needs },
    { key: "waiting", title: "Waiting for bus", description: "Operators who must spawn or enter their bus.", rows: grouped.waiting },
    { key: "active", title: "Active route or Free Drive", description: "Operators currently assigned to service.", rows: grouped.active },
  ];

  return (
    <main className="route-assignment-workspace">
      <div className="route-assignment-workspace__inner">
        <header className="route-assignment-intro">
          <div>
            <p className="eyebrow">Lower Mystic · Live control</p>
            <h2>Route assignments</h2>
            <p>{hasScheduledTimetable ? "Assign each operator to an unstarted scheduled trip and its complete operating block." : "No published service timetable is active. Unscheduled route assignment remains available as a fallback."}</p>
          </div>
          <div className="route-assignment-intro__count">
            <strong>{rows.length}</strong>
            <span>Bus Operators</span>
          </div>
        </header>

        {timetableLoading ? <div className="route-assignment-timetable-state"><LoaderCircle className="is-spinning" size={16} /> Loading scheduled blocks…</div> : null}
        {timetableError ? <div className="route-assignment-timetable-state route-assignment-timetable-state--error"><TriangleAlert size={16} /> {timetableError}<button type="button" onClick={() => void loadTimetable()}>Retry</button></div> : null}
        {hasScheduledTimetable ? <div className="route-assignment-timetable-state"><CalendarClock size={16} /><span><strong>{timetable?.service.status === "active" ? "Scheduled service active" : "Published timetable"}</strong> · Block assignment is primary; the route command stages automatically when the operator is ready.</span></div> : null}

        {rows.length === 0 ? (
          <section className="route-assignment-empty">
            <BusFront size={30} />
            <h3>No Bus Operators online</h3>
            <p>Operators will appear here as soon as the shift reporter sees them.</p>
          </section>
        ) : null}

        {sections.map((section) => (
          <section className="route-assignment-group" key={section.key}>
            <header className="route-assignment-group__header">
              <div>
                <h3>{section.title}</h3>
                <p>{section.description}</p>
              </div>
              <span>{section.rows.length}</span>
            </header>
            {section.rows.length ? (
              <div className="route-assignment-list">
                {section.rows.map(({ item, player }) => {
                  const userId = player.userId;
                  const routes = Array.isArray(item.availableRoutes)
                    ? item.availableRoutes.filter((route) => APPROVED_RAW_ROUTE_CODES.has(normalizeRouteCode(route.code)))
                    : [];
                  const assignment = localAssignments[userId] || item.routeAssignment || null;
                  const assignmentStatus = statusPresentation(assignment);
                  const pending = Boolean(assignment && PENDING_STATUSES.has(assignment.status));
                  const selectedRoute = selections[userId] || normalizeRouteCode(item.timetable?.routeCode) || "";
                  const scheduledChoices = tripChoicesFor(item);
                  const selectedTripId = selectedTripIds[userId] || "";
                  const selectedTrip = scheduledChoices.find((choice) => String(choice.trip.id) === selectedTripId)?.trip || null;
                  const currentRoute = normalizeRouteCode(item.freedriveEnabled ? "FD" : item.routeCode);
                  const active = section.key === "active";
                  const busImage = getBusImageSrc(item.bus);
                  const progress = buildRouteProgressFromLiveData({
                    orderedStops: player.orderedRouteStops,
                    routeCode: player.routeCode,
                    currentStop: player.currentStopCode,
                    nextStop: player.nextStop,
                  });
                  const needsConfirmation = Boolean(selectedTrip) || (active && selectedRoute !== currentRoute);
                  const canAssign = hasScheduledTimetable
                    ? Boolean(selectedTrip)
                    : rawRouteFallback && Boolean(selectedRoute) && item.routeAssignmentReady === true;

                  return (
                    <article
                      className="route-assignment-row"
                      key={userId}
                      onContextMenu={(event) => onPlayerContextMenu?.(event, userId)}
                    >
                      <button className="route-assignment-row__identity" type="button" onClick={() => onOpenPlayer(userId)}>
                        <span className="route-assignment-row__avatar-wrap">
                          <Avatar src={avatarUrl(userId)} alt="" className="route-assignment-row__avatar" />
                          {player.conversationUnreadCount ? (
                            <b className={`route-assignment-row__message-badge${player.conversationHasUnreadAlert ? " route-assignment-row__message-badge--alert" : ""}`}>
                              {player.conversationUnreadCount > 99 ? "99+" : player.conversationUnreadCount}
                            </b>
                          ) : null}
                        </span>
                        <span>
                          <strong>{player.displayName}</strong>
                          <small>@{player.username}</small>
                        </span>
                      </button>

                      <button className="route-assignment-row__bus" type="button" onClick={() => onOpenPlayer(userId)}>
                        <span className="route-assignment-row__bus-image">
                          {busImage ? <img src={busImage} alt="" /> : <BusFront size={24} />}
                        </span>
                        <span>
                          <small>Bus</small>
                          <strong>{prettifyBusName(item.bus) || "Waiting for bus"}</strong>
                          <span>{item.vehicle ? `Vehicle ${item.vehicle}` : "No vehicle reported"}</span>
                        </span>
                      </button>

                      <div className="route-assignment-row__current">
                        <small>{active ? "Current assignment" : "Status"}</small>
                        <strong>
                          {active
                            ? currentRoute === "FD" ? "Free Drive" : currentRoute ? `Route ${currentRoute}` : "Awaiting route"
                            : section.key === "waiting" ? "Not ready" : "Awaiting route"}
                        </strong>
                        {assignmentStatus ? (
                          <span className={`route-assignment-status route-assignment-status--${assignmentStatus.tone}`}>
                            <assignmentStatus.icon size={13} /> {assignmentStatus.label}
                          </span>
                        ) : null}
                        {item.timetable ? (
                          <button type="button" className={`route-assignment-row__schedule route-assignment-row__schedule--${item.timetable.timingState || "no_data"}`} onClick={() => onOpenTimetable?.({ tripId: item.timetable?.tripId, blockId: item.timetable?.blockId })} disabled={!onOpenTimetable}>
                            <strong>{item.timetable.tripPublicId || item.timetable.tripId || "Scheduled trip"}</strong>
                            <span>
                              {item.timetable.blockPublicId || item.timetable.blockId || "No block"} · {formatLocalTime(item.timetable.scheduledDepartureAt)}
                            </span>
                            {typeof item.timetable.deviationSeconds === "number" ? (
                              <small>{timingStateLabel(item.timetable.timingState)} · {formatDeviation(item.timetable.deviationSeconds)}</small>
                            ) : null}
                            {onOpenTimetable ? <span className="route-assignment-row__schedule-action"><CalendarClock size={11} /> View block</span> : null}
                          </button>
                        ) : null}
                      </div>

                      <button className="route-assignment-row__progress" type="button" onClick={() => onOpenPlayer(userId)}>
                        {currentRoute === "FD" ? (
                          <span className="route-assignment-row__free-drive"><Route size={20} /><strong>N/A</strong></span>
                        ) : (
                          <RouteProgressRing snapshot={progress} size={62} strokeWidth={7} />
                        )}
                        <small>Completion</small>
                      </button>

                      <div className="route-assignment-row__controls">
                        {hasScheduledTimetable ? (
                          <ScheduledTripPicker
                            choices={scheduledChoices}
                            selectedTripId={selectedTripId}
                            open={openPickerId === userId}
                            disabled={disabled || pending || Boolean(timetableError)}
                            onOpenChange={(open) => setOpenPickerId(open ? userId : null)}
                            onSelect={(trip) => {
                              setSelectedTripIds((current) => ({ ...current, [userId]: String(trip.id) }));
                              setSelections((current) => ({ ...current, [userId]: normalizeRouteCode(trip.routeCode) }));
                              setConfirmingId(null);
                            }}
                          />
                        ) : rawRouteFallback ? (
                          <div className="route-assignment-unscheduled-fallback">
                            <small>Unscheduled fallback</small>
                            <RoutePicker
                              routes={routes}
                              scheduledRoutes={scheduledRoutes}
                              selected={selectedRoute}
                              open={openPickerId === userId}
                              disabled={disabled || pending || item.routeAssignmentReady !== true}
                              onOpenChange={(open) => setOpenPickerId(open ? userId : null)}
                              onSelect={(routeCode) => {
                                setSelections((current) => ({ ...current, [userId]: routeCode }));
                                setSelectedTripIds((current) => ({ ...current, [userId]: "" }));
                                setConfirmingId(null);
                              }}
                            />
                          </div>
                        ) : <button type="button" className="route-picker__trigger" disabled>Checking timetable…</button>}
                        {confirmingId === userId ? (
                          <div className="route-assignment-confirm">
                            <span>{selectedTrip ? `Assign Block ${selectedTrip.blockPublicId || selectedTrip.blockId || "N/A"} from ${formatLocalTime(selectedTrip.scheduledDepartureAt)}?` : `Replace ${currentRoute === "FD" ? "Free Drive" : `Route ${currentRoute}`}?`}</span>
                            <button type="button" onClick={() => void applyAssignment(userId, selectedTrip)}>Confirm</button>
                            <button type="button" onClick={() => setConfirmingId(null)}>Cancel</button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="route-assignment-row__assign"
                            disabled={disabled || pending || !canAssign}
                            onClick={() => {
                              if (needsConfirmation) setConfirmingId(userId);
                              else void applyAssignment(userId, selectedTrip);
                            }}
                          >
                            {pending ? "Applying…" : hasScheduledTimetable ? (active ? "Assign next" : "Assign block") : active ? "Reassign" : "Assign"}
                          </button>
                        )}
                        {localErrors[userId] ? <p className="route-assignment-row__error">{localErrors[userId]}</p> : null}
                        {assignment?.failureMessage && assignmentStatus?.tone === "error" ? (
                          <p className="route-assignment-row__error">{assignment.failureMessage}</p>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="route-assignment-group__empty">No operators in this queue.</p>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
