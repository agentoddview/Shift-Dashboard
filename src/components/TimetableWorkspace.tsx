import {
  AlertTriangle,
  ArrowRight,
  BusFront,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  CircleGauge,
  Clock3,
  FilePenLine,
  LoaderCircle,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Route,
  TimerReset,
  UserRoundCheck,
  UserRoundPlus,
  X,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAccountTimeZone } from "../TimezoneContext";
import type { Player } from "../dashboard";
import { useTheme } from "../ThemeContext";
import {
  assignShiftTimetableTrip,
  cancelShiftTimetableTrip,
  changeShiftTimetableHeadway,
  createExtraShiftTimetableTrip,
  getShiftDispatchTimetableBlock,
  getShiftDispatchTimetable,
  getShiftDispatchTimetableTrip,
  LOWER_MYSTIC_TIMETABLE_ROUTE_CODES,
  previewShiftTimetableTripRetime,
  reassignShiftTimetableBlock,
  retimeShiftTimetableTrip,
  setShiftTimetableBlockPaused,
  setShiftTimetableRoutePaused,
  ShiftApiError,
  startShiftTimetableService,
  type ShiftDispatchTimetable,
  type ShiftTimetableBlock,
  type ShiftTimetableAssignmentHistory,
  type ShiftPlayerPresence,
  type ShiftTimetableRouteFamily,
  type ShiftTimetableRetimePreview,
  type ShiftTimetableTrip,
} from "../shifts";
import {
  attentionReasonLabel,
  buildTimetableBoardGroups,
  mergeTimetableTripDetail,
  representativeTripForBlock,
  timetableBlockKey,
  tripsForTimetableBlock,
} from "../utils/timetableBoard";
import {
  formatDeviation,
  formatDurationSeconds,
  formatLocalDateTime,
  formatLocalTime,
  formatTimetableProgressSource,
  headwayStateLabel,
  normalizeTimingState,
  timingStateLabel,
  tripStatusLabel,
} from "../utils/timetable";
import { formatTimeInZone, getTimeZoneContextLabel, resolveDateTimeLocal, toDateTimeLocalValue } from "../timezone";
import { Avatar } from "./Avatar";
import TimetablePlanEditor from "./TimetablePlanEditor";
import "./TimetableWorkspace.css";

type GroupKey = "needsOperator" | "active" | "upcoming" | "attention" | "completed" | "missedCancelled";
type Operation =
  | { type: "assign"; trip: ShiftTimetableTrip }
  | { type: "retime"; trip: ShiftTimetableTrip }
  | { type: "cancel"; trip: ShiftTimetableTrip }
  | { type: "extra"; routeFamily?: string }
  | { type: "reassign"; trip: ShiftTimetableTrip; block: ShiftTimetableBlock }
  | { type: "headway"; route: ShiftTimetableRouteFamily }
  | { type: "blockState"; trip: ShiftTimetableTrip; block: ShiftTimetableBlock; paused: boolean }
  | { type: "routeState"; route: ShiftTimetableRouteFamily; paused: boolean };

type OperationValues = { operatorId?: number; departureAt?: string; delayMinutes?: number; headwayMinutes?: number; routeCode?: string; note?: string };

type TimetableWorkspaceProps = {
  shiftId: string;
  serverKey: string | null;
  stale: boolean;
  players: Player[];
  avatarUrl: (userId: number) => string;
  onOpenPlayer: (userId: number) => void;
  onAuthRequired: () => void;
  focus?: TimetableWorkspaceFocus | null;
  presence: ShiftPlayerPresence[];
  recoveryPending?: boolean;
  onRecoverRoute?: (userId: number, mode: "refresh" | "full_reset") => void;
};

export type TimetableWorkspaceFocus = {
  tripId?: string | number | null;
  blockId?: string | number | null;
  nonce: number;
};

const GROUPS: Array<{ key: GroupKey; label: string; description: string }> = [
  { key: "needsOperator", label: "Unassigned blocks", description: "The next unassigned departure from each block. Later trips remain visible in the complete block schedule." },
  { key: "active", label: "Active now", description: "Trips currently in service." },
  { key: "upcoming", label: "Upcoming", description: "Scheduled departures in the rolling horizon." },
  { key: "attention", label: "Attention", description: "Only paused blocks and conditions that require dispatcher intervention. One row represents each affected block." },
  { key: "completed", label: "Completed", description: "Finished scheduled trips." },
  { key: "missedCancelled", label: "Service exceptions", description: "Each trip retains its exact missed, cancelled, or incomplete status." },
];

function isAbortError(error: unknown) {
  return Boolean(error && typeof error === "object" && "name" in error && error.name === "AbortError");
}

function supportedTrips(trips: ShiftTimetableTrip[]) {
  return trips.filter((trip) => (LOWER_MYSTIC_TIMETABLE_ROUTE_CODES as readonly string[]).includes(String(trip.routeCode)));
}

function formatMetric(value: number | null | undefined, suffix = "") {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${Math.round(value)}${suffix}`;
}

function TimetableStatus({ trip }: { trip: ShiftTimetableTrip }) {
  const state = normalizeTimingState(trip.timingState);
  return (
    <span className={`timetable-timing timetable-timing--${state}`}>
      <span />
      {trip.deviationSeconds == null ? tripStatusLabel(trip.status) : `${timingStateLabel(state)} ${formatDeviation(trip.deviationSeconds)}`}
    </span>
  );
}

function formatStopClockPair(arrivalAt?: string | null, departureAt?: string | null) {
  if (!arrivalAt && !departureAt) return "N/A";
  return `A ${formatLocalTime(arrivalAt)} · D ${formatLocalTime(departureAt)}`;
}

function actualDwellSeconds(arrivalAt?: string | null, departureAt?: string | null) {
  if (!arrivalAt || !departureAt) return null;
  const seconds = Math.round((Date.parse(departureAt) - Date.parse(arrivalAt)) / 1000);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

function TripRow({
  trip,
  attentionReason,
  selected,
  player,
  avatarUrl,
  onSelect,
  onOpenPlayer,
}: {
  key?: string | number;
  trip: ShiftTimetableTrip;
  attentionReason?: string | null;
  selected: boolean;
  player: Player | null;
  avatarUrl: (userId: number) => string;
  onSelect: () => void;
  onOpenPlayer: (userId: number) => void;
}) {
  const operatorId = Number(trip.operatorRobloxUserId || 0);
  const operatorName = trip.operatorDisplayName || player?.displayName || trip.operatorUsername || player?.username || "Needs operator";
  return (
    <article className={`timetable-trip-row${selected ? " is-selected" : ""}`}>
      <button type="button" className="timetable-trip-row__main" onClick={onSelect} aria-label={`Open ${trip.publicId || trip.id}`}>
        <time dateTime={trip.scheduledDepartureAt}>{formatLocalTime(trip.scheduledDepartureAt)}</time>
        <span className="timetable-trip-row__route"><strong>{trip.routeCode}</strong><span>{trip.direction || "Service"}</span></span>
        <span className="timetable-trip-row__journey"><strong>{trip.origin || "Origin"} <ArrowRight size={12} /> {trip.destination || "Destination"}</strong><small>{trip.publicId || trip.id} · {trip.blockPublicId || trip.blockId || "No block"}</small></span>
        <span className="timetable-trip-row__next">
          <small>{trip.currentStop ? `At ${trip.currentStop}` : "Route progress not reported"}</small>
          <strong>Next stop · {trip.nextStop || "Not reported"}</strong>
          <span>Timepoint {trip.nextTimepoint || "N/A"} · {formatLocalTime(trip.nextTimepointScheduledAt)}{trip.etaAt ? ` · ETA ${formatLocalTime(trip.etaAt)}` : ""}</span>
        </span>
        <span className="timetable-trip-row__status">
          <TimetableStatus trip={trip} />
          {attentionReason ? <small className="is-attention">{attentionReasonLabel(attentionReason)}</small> : trip.headwayState && trip.headwayState !== "no_data" ? <small className={`is-${trip.headwayState}`}>{headwayStateLabel(trip.headwayState)} · {formatDurationSeconds(trip.headwaySeconds)} / {formatDurationSeconds(trip.plannedHeadwaySeconds)} planned</small> : null}
        </span>
        <ChevronRight size={16} className="timetable-trip-row__chevron" />
      </button>
      <button type="button" className="timetable-trip-row__operator" onClick={() => operatorId > 0 && onOpenPlayer(operatorId)} disabled={operatorId <= 0}>
        {operatorId > 0 ? <Avatar src={avatarUrl(operatorId)} alt="" /> : <span className="timetable-trip-row__operator-empty"><UserRoundPlus size={15} /></span>}
        <span><strong>{operatorName}</strong><small>{trip.vehicle || trip.bus || (operatorId > 0 ? "Waiting for vehicle" : "Assign operator")}</small></span>
      </button>
    </article>
  );
}

function TripInspector({
  trip,
  block,
  blockTrips,
  blockAssignments,
  blockDetailError,
  disabled,
  player,
  avatarUrl,
  onClose,
  onOpenPlayer,
  onSelectTrip,
  onOperation,
  recoveryCapabilities,
  recoveryPending,
  onRefreshRoute,
  onRequestFullReset,
}: {
  trip: ShiftTimetableTrip;
  block: ShiftTimetableBlock | null;
  blockTrips: ShiftTimetableTrip[];
  blockAssignments: ShiftTimetableAssignmentHistory[];
  blockDetailError: string | null;
  disabled: boolean;
  player: Player | null;
  avatarUrl: (userId: number) => string;
  onClose: () => void;
  onOpenPlayer: (userId: number) => void;
  onSelectTrip: (tripId: string | number) => void;
  onOperation: (operation: Operation) => void;
  recoveryCapabilities?: { refresh: boolean; fullReset: boolean } | null;
  recoveryPending: boolean;
  onRefreshRoute: () => void;
  onRequestFullReset: () => void;
}) {
  const operatorId = Number(trip.operatorRobloxUserId || 0);
  const mutable = ["scheduled", "reserved", "extra", "overdue"].includes(trip.status);
  const timetableStopName = trip.currentStop?.trim() || null;
  const timetableStopCode = trip.confirmedStopCode?.trim() || null;
  const currentRouteStop = timetableStopName || timetableStopCode;
  const liveStopCode = trip.liveStopCode?.trim() || null;
  const timetableStopAliases = [timetableStopName, timetableStopCode]
    .filter((value): value is string => Boolean(value))
    .map((value) => value.toLocaleLowerCase());
  const liveStopDiffers = Boolean(
    liveStopCode &&
    !timetableStopAliases.includes(liveStopCode.toLocaleLowerCase()),
  );
  const progressSource = formatTimetableProgressSource(trip.progressSource, trip.progressObservedAt);
  return (
    <aside className="timetable-trip-inspector" aria-label="Trip inspector">
      <header>
        <div><p>{trip.publicId || trip.id}</p><h3>Route {trip.routeCode}</h3><span>{trip.origin || "Origin"} → {trip.destination || "Destination"}</span></div>
        <button type="button" onClick={onClose} aria-label="Close trip inspector"><X /></button>
      </header>
      <div className="timetable-trip-inspector__scroll">
        <section className="timetable-trip-inspector__hero">
          <div><small>Scheduled departure</small><strong>{formatLocalTime(trip.scheduledDepartureAt)}</strong><span>{formatLocalDateTime(trip.scheduledDepartureAt)}</span></div>
          <div><small>Scheduled arrival</small><strong>{formatLocalTime(trip.scheduledArrivalAt)}</strong><span>{trip.isExtra ? "Extra trip" : `Block ${trip.blockPublicId || trip.blockId || "N/A"}`}</span></div>
          <TimetableStatus trip={trip} />
        </section>
        <section className="timetable-trip-inspector__operator">
          <p>Operator & vehicle</p>
          {operatorId > 0 ? <button type="button" onClick={() => onOpenPlayer(operatorId)}><Avatar src={avatarUrl(operatorId)} alt="" /><span><strong>{trip.operatorDisplayName || player?.displayName || trip.operatorUsername || player?.username || `User ${operatorId}`}</strong><small>{trip.vehicle || trip.bus || "Waiting for vehicle"}</small></span><ChevronRight size={15} /></button> : <div><span className="timetable-trip-row__operator-empty"><UserRoundPlus /></span><span><strong>Needs operator</strong><small>Assign before departure</small></span></div>}
        </section>
        {block ? (
          <section className="timetable-block-schedule" aria-label="Complete block schedule">
            <header>
              <div>
                <p>Complete block</p>
                <h4>{block.publicId || `Block ${block.id}`}</h4>
              </div>
              <span>{blockTrips.length} {blockTrips.length === 1 ? "trip" : "trips"}</span>
            </header>
            {block.attentionReason ? <p className="timetable-block-schedule__attention"><AlertTriangle size={13} /> {attentionReasonLabel(block.attentionReason)}</p> : null}
            <div className="timetable-block-schedule__list">
              {blockTrips.map((item) => (
                <button
                  type="button"
                  className={String(item.id) === String(trip.id) ? "is-current" : ""}
                  key={item.id}
                  onClick={() => onSelectTrip(item.id)}
                  aria-current={String(item.id) === String(trip.id) ? "true" : undefined}
                >
                  <time dateTime={item.scheduledDepartureAt}>{formatLocalTime(item.scheduledDepartureAt)}</time>
                  <span><strong>Route {item.routeCode}</strong><small>{item.origin || "Origin"} → {item.destination || "Destination"}</small></span>
                  <span className={`is-${String(item.status)}`}>{tripStatusLabel(item.status)}</span>
                  <ChevronRight size={13} />
                </button>
              ))}
            </div>
            {blockDetailError ? <p className="timetable-block-schedule__error"><AlertTriangle size={13} /> {blockDetailError}</p> : null}
            {blockAssignments.length ? (
              <div className="timetable-block-assignment-history">
                <header><span>Assignment history</span><strong>{blockAssignments.length}</strong></header>
                <div>
                  {blockAssignments.map((assignment) => (
                    <article key={assignment.id}>
                      <Avatar src={avatarUrl(assignment.robloxUserId)} alt="" />
                      <span><strong>{assignment.operatorUsername || `User ${assignment.robloxUserId}`}</strong><small>{assignment.routeCode ? `Route ${assignment.routeCode}` : "Block assignment"} · {formatLocalDateTime(assignment.updatedAt)}</small>{assignment.failureMessage || assignment.releaseReason ? <em>{assignment.failureMessage || assignment.releaseReason}</em> : null}</span>
                      <b className={`is-${assignment.status}`}>{assignment.status.replace("_", " ")}</b>
                    </article>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
        <section className="timetable-trip-inspector__facts">
          <div className="timetable-trip-inspector__fact--primary">
            <small>Current route stop</small>
            <strong title={currentRouteStop || undefined}>{currentRouteStop || "N/A"}</strong>
            <span className="timetable-trip-inspector__fact-source">{progressSource}</span>
          </div>
          {liveStopDiffers ? <div><small>Live reported stop</small><strong title={liveStopCode || undefined}>{liveStopCode}</strong><span className="timetable-trip-inspector__fact-source">Raw reporter value · awaiting route-progress reconciliation</span></div> : null}
          <div><small>Next stop</small><strong>{trip.nextStop || "N/A"}</strong></div>
          <div><small>Next stop scheduled</small><strong>{formatLocalTime(trip.nextStopScheduledAt)}</strong></div>
          <div><small>Next timepoint</small><strong>{trip.nextTimepoint || "N/A"}</strong></div>
          <div><small>Timepoint scheduled</small><strong>{formatLocalTime(trip.nextTimepointScheduledAt)}</strong></div>
          <div><small>Timepoint ETA</small><strong>{formatLocalTime(trip.etaAt)}</strong></div>
          <div><small>Route-progress deviation</small><strong>{formatDeviation(trip.deviationSeconds)}</strong></div>
          <div><small>Headway actual / planned</small><strong>{formatDurationSeconds(trip.headwaySeconds)} / {formatDurationSeconds(trip.plannedHeadwaySeconds)}</strong></div>
        </section>
        <section className="timetable-trip-inspector__actions">
          <p>Live controls</p>
          <div>
            <button type="button" disabled={disabled || !mutable} onClick={() => onOperation({ type: "assign", trip })}><UserRoundPlus size={14} /> {operatorId > 0 ? "Change operator" : "Assign"}</button>
            <button type="button" disabled={disabled || !mutable} onClick={() => onOperation({ type: "retime", trip })}><TimerReset size={14} /> Retime</button>
            {block ? <button type="button" disabled={disabled || !mutable} onClick={() => onOperation({ type: "reassign", trip, block })}><RefreshCw size={14} /> Reassign block</button> : null}
            {block ? <button type="button" disabled={disabled || block.status === "completed"} onClick={() => onOperation({ type: "blockState", trip, block, paused: block.status !== "paused" })}>{block.status === "paused" ? <Play size={14} /> : <Pause size={14} />} {block.status === "paused" ? "Resume block" : "Pause block"}</button> : null}
            <button type="button" className="is-danger" disabled={disabled || !mutable} onClick={() => onOperation({ type: "cancel", trip })}><XCircle size={14} /> Cancel trip</button>
          </div>
        </section>
        {operatorId > 0 && (recoveryCapabilities?.refresh || recoveryCapabilities?.fullReset) ? (
          <section className="timetable-route-recovery">
            <header><div><p>Supervisor recovery</p><h4>Route & destination system</h4></div><span>Audited</span></header>
            <p>Use refresh for a blank destination board or stuck route UI. Full reset clears the active route state before the timetable is reapplied in game.</p>
            <div>
              {recoveryCapabilities.refresh ? <button type="button" disabled={disabled || recoveryPending} onClick={onRefreshRoute}><RefreshCw size={13} /> Refresh destination & route UI</button> : null}
              {recoveryCapabilities.fullReset ? <button type="button" className="is-danger" disabled={disabled || recoveryPending} onClick={onRequestFullReset}><TimerReset size={13} /> Full route-system reset</button> : null}
            </div>
          </section>
        ) : null}
        <section className="timetable-stop-times">
          <header><div><p>Stop timing</p><h4>Scheduled and actual</h4></div><span>{trip.stops?.length || 0} stops</span></header>
          {trip.stops?.length ? (
            <div className="timetable-stop-times__list">
              {trip.stops.map((stop) => {
                const sequence = stop.stopSequence ?? stop.sequence ?? 0;
                const actualDwell = actualDwellSeconds(stop.actualArrivalAt, stop.actualDepartureAt);
                return (
                  <div className={`timetable-stop-time timetable-stop-time--${normalizeTimingState(stop.timingState)}`} key={`${sequence}-${stop.stopName}`}>
                    <div className="timetable-stop-time__topline">
                      <span className="timetable-stop-time__sequence">{sequence}</span>
                      <span className="timetable-stop-time__name" title={stop.stopName}>
                        <strong>{stop.stopName}</strong>
                        <small>{stop.isTimepoint ? "Official timepoint" : "Scheduled stop"}</small>
                      </span>
                      <span className="timetable-stop-time__deviation">{formatDeviation(stop.deviationSeconds)}</span>
                    </div>
                    <div className="timetable-stop-time__metrics">
                      <span><small>Scheduled A / D</small><strong>{formatStopClockPair(stop.scheduledArrivalAt, stop.scheduledDepartureAt)}</strong></span>
                      <span><small>Actual A / D</small><strong>{formatStopClockPair(stop.actualArrivalAt, stop.actualDepartureAt)}</strong></span>
                      <span><small>Dwell sched / actual</small><strong>{formatDurationSeconds(stop.dwellSeconds)} / {formatDurationSeconds(actualDwell)}</strong></span>
                    </div>
                  </div>
              )})}
            </div>
          ) : <p className="timetable-empty-inline">Stop times will appear after this trip is generated from a published pattern.</p>}
        </section>
      </div>
    </aside>
  );
}

function OperationDialog({
  operation,
  players,
  pending,
  onClose,
  onPreviewRetime,
  onSubmit,
}: {
  operation: Operation;
  players: Player[];
  pending: boolean;
  onClose: () => void;
  onPreviewRetime: (values: OperationValues) => Promise<ShiftTimetableRetimePreview>;
  onSubmit: (values: OperationValues, confirmConflicts: boolean) => void;
}) {
  const { theme } = useTheme();
  const { timeZone } = useAccountTimeZone();
  const trip = "trip" in operation ? operation.trip : null;
  const [operatorId, setOperatorId] = useState(Number(trip?.operatorRobloxUserId || 0));
  const [departureAt, setDepartureAt] = useState(toDateTimeLocalValue(trip?.scheduledDepartureAt, timeZone));
  const [delayMinutes, setDelayMinutes] = useState(0);
  const [headwayMinutes, setHeadwayMinutes] = useState(operation.type === "headway" ? Math.round(operation.route.headwaySeconds / 60) : 15);
  const [routeCode, setRouteCode] = useState(operation.type === "extra" ? LOWER_MYSTIC_TIMETABLE_ROUTE_CODES[0] : trip?.routeCode || LOWER_MYSTIC_TIMETABLE_ROUTE_CODES[0]);
  const [note, setNote] = useState("");
  const [retimePreview, setRetimePreview] = useState<ShiftTimetableRetimePreview | null>(null);
  const [previewPending, setPreviewPending] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const busOperators = players.filter((player) => `${player.team} ${player.role}`.toLowerCase().includes("bus operator"));
  const isPauseOperation = operation.type === "blockState" || operation.type === "routeState";
  const willPause = isPauseOperation ? operation.paused : false;
  const labels: Record<Operation["type"], { title: string; description: string; submit: string }> = {
    assign: { title: "Assign trip", description: "Reserve this trip for an online Bus Operator.", submit: "Assign trip" },
    reassign: { title: "Reassign block", description: "Relief begins at this unstarted trip; an active trip is never transferred.", submit: "Reassign block" },
    retime: { title: "Retime trip", description: "Later trips in this block will cascade and headway conflicts will be audited.", submit: "Apply retime" },
    cancel: { title: "Cancel trip", description: "Cancellation is permanent and remains in timetable history.", submit: "Cancel trip" },
    extra: { title: "Add Extra", description: "Extras use a single-trip block and are excluded from scheduled reliability totals.", submit: "Create Extra" },
    headway: { title: "Change future headway", description: "Only unstarted trips after the effective time are regenerated.", submit: "Change headway" },
    blockState: { title: willPause ? "Pause block" : "Resume block", description: willPause ? "Automatic chaining stops until a dispatcher resumes or assigns relief." : "Automatic route chaining resumes from the next eligible trip.", submit: willPause ? "Pause block" : "Resume block" },
    routeState: { title: willPause ? "Pause route family" : "Resume route family", description: willPause ? "Active trips finish; future trips become suspended." : "Service regenerates from the current rolling horizon.", submit: willPause ? "Pause route" : "Resume route" },
  };
  const copy = labels[operation.type];
  const departureResolution = resolveDateTimeLocal(departureAt, timeZone);
  const requiresDeparture = operation.type === "retime" || operation.type === "extra" || operation.type === "headway";
  const invalidDeparture = requiresDeparture && !delayMinutes && !departureResolution.date;
  const operationTimeZoneLabel = getTimeZoneContextLabel(timeZone, departureResolution.date || new Date());
  const values = (): OperationValues => ({ operatorId: operatorId || undefined, departureAt: departureResolution.date?.toISOString(), delayMinutes, headwayMinutes, routeCode, note: note.trim() || undefined });
  const resetPreview = () => { setRetimePreview(null); setPreviewError(null); };
  const previewRetime = async () => {
    setPreviewPending(true);
    setPreviewError(null);
    try { setRetimePreview(await onPreviewRetime(values())); }
    catch (error) { setPreviewError(error instanceof Error ? error.message : "Retime preview failed."); }
    finally { setPreviewPending(false); }
  };
  return createPortal(
    <div className={`theme-${theme} timetable-modal-backdrop timetable-operation-backdrop`} role="presentation" onMouseDown={(event) => event.currentTarget === event.target && !pending && onClose()}>
      <section className="timetable-operation-dialog" role="dialog" aria-modal="true" aria-labelledby="timetable-operation-title">
        <header><div><p>Dispatcher control</p><h3 id="timetable-operation-title">{copy.title}</h3><span>{copy.description}</span></div><button type="button" onClick={onClose} disabled={pending} aria-label="Close"><X /></button></header>
        <div className="timetable-operation-dialog__body">
          {(operation.type === "assign" || operation.type === "reassign") ? <label><span>Bus Operator</span><select value={operatorId || ""} onChange={(event) => setOperatorId(Number(event.target.value))}><option value="">Select operator</option>{busOperators.map((player) => <option value={player.userId} key={player.userId}>{player.displayName} (@{player.username})</option>)}</select></label> : null}
          {operation.type === "retime" ? <><label><span>New departure</span><input type="datetime-local" value={departureAt} onChange={(event) => { setDepartureAt(event.target.value); resetPreview(); }} /></label><label><span>Or delay by minutes</span><input type="number" min="-60" max="180" value={delayMinutes} onChange={(event) => { setDelayMinutes(Number(event.target.value)); resetPreview(); }} /></label></> : null}
          {operation.type === "extra" ? <><label><span>Route</span><select value={routeCode} onChange={(event) => setRouteCode(event.target.value)}>{LOWER_MYSTIC_TIMETABLE_ROUTE_CODES.map((code) => <option key={code}>{code}</option>)}</select></label><label><span>Departure</span><input type="datetime-local" value={departureAt} onChange={(event) => setDepartureAt(event.target.value)} /></label><label><span>Operator (optional)</span><select value={operatorId || ""} onChange={(event) => setOperatorId(Number(event.target.value))}><option value="">Unassigned</option>{busOperators.map((player) => <option value={player.userId} key={player.userId}>{player.displayName} (@{player.username})</option>)}</select></label></> : null}
          {operation.type === "headway" ? <><label><span>Headway</span><div className="timetable-input-unit"><input type="number" min="2" max="120" value={headwayMinutes} onChange={(event) => setHeadwayMinutes(Number(event.target.value))} /><span>minutes</span></div></label><label><span>Effective at</span><input type="datetime-local" value={departureAt} onChange={(event) => setDepartureAt(event.target.value)} /></label></> : null}
          {requiresDeparture ? <p className="timetable-operation-timezone">Times shown in {operationTimeZoneLabel}.</p> : null}
          {requiresDeparture && departureResolution.message ? <p className="timetable-operation-error"><AlertTriangle size={13} />{departureResolution.message}</p> : null}
          <label><span>Audit note (optional)</span><textarea maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Reason or operating instruction" /></label>
          {operation.type === "retime" && retimePreview ? <section className={`timetable-retime-preview${retimePreview.requiresConfirmation ? " has-conflicts" : ""}`}>
            <header><div><small>Cascade preview</small><strong>{retimePreview.affectedTrips.length} trips move {formatDeviation(retimePreview.deltaSeconds)}</strong></div><span>{retimePreview.conflicts.length} conflicts</span></header>
            <div className="timetable-retime-preview__trips">{retimePreview.affectedTrips.map((affected) => <div key={affected.tripId}><span>Trip {affected.tripId}</span><strong>{formatLocalTime(affected.scheduledDepartureAt)} → {formatLocalTime(affected.scheduledArrivalAt)}</strong></div>)}</div>
            {retimePreview.conflicts.length ? <div className="timetable-retime-preview__conflicts">{retimePreview.conflicts.map((conflict, index) => conflict.type === "headway" ? <p key={`${conflict.type}-${conflict.tripId}-${index}`}><AlertTriangle size={13} /><span>Trip {conflict.tripId}: {formatDurationSeconds(conflict.headwaySeconds)} headway vs {formatDurationSeconds(conflict.plannedHeadwaySeconds)} planned (conflicts with {conflict.conflictingTripId}).</span></p> : <p key={`${conflict.type}-${conflict.tripId}-${index}`}><AlertTriangle size={13} /><span>Trip {conflict.tripId}: terminal recovery short by {formatDurationSeconds(conflict.shortfallSeconds)} after trip {conflict.previousTripId}.</span></p>)}</div> : <p className="timetable-retime-preview__clear"><CheckCircle2 size={13} /> No headway or recovery conflicts.</p>}
          </section> : null}
          {previewError ? <p className="timetable-operation-error"><AlertTriangle size={13} />{previewError}</p> : null}
        </div>
        <footer><button type="button" className="timetable-button timetable-button--secondary" onClick={onClose} disabled={pending || previewPending}>Keep current</button><button type="button" className={`timetable-button ${operation.type === "cancel" ? "timetable-button--danger" : "timetable-button--primary"}`} disabled={pending || previewPending || invalidDeparture || ((operation.type === "assign" || operation.type === "reassign") && operatorId <= 0)} onClick={() => operation.type === "retime" && !retimePreview ? void previewRetime() : onSubmit(values(), Boolean(retimePreview?.requiresConfirmation))}>{pending ? "Applying…" : previewPending ? "Checking conflicts…" : operation.type === "retime" && !retimePreview ? "Preview retime" : operation.type === "retime" ? (retimePreview?.requiresConfirmation ? "Confirm conflicts & retime" : "Confirm retime") : copy.submit}</button></footer>
      </section>
    </div>,
    document.body,
  );
}

function RecentBlockAssignments({
  assignments,
  players,
  avatarUrl,
  onOpenAssignment,
}: {
  assignments: ShiftTimetableAssignmentHistory[];
  players: Player[];
  avatarUrl: (userId: number) => string;
  onOpenAssignment: (assignment: ShiftTimetableAssignmentHistory) => void;
}) {
  const playerById = new Map(players.map((player) => [player.userId, player]));
  if (!assignments.length) return null;
  return (
    <section className="timetable-recent-blocks" aria-label="Recent block assignments">
      <header>
        <div><p>Assignments</p><h3>Recent block assignments</h3></div>
        <span>Live operators · select a block to inspect every trip</span>
      </header>
      <div className="timetable-recent-blocks__rail">
        {assignments.slice(0, 12).map((assignment) => {
          const operatorId = Number(assignment.robloxUserId);
          const player = playerById.get(operatorId);
          const state = assignment.releasedAt ? "released" : assignment.status;
          return (
            <button type="button" key={assignment.id} onClick={() => onOpenAssignment(assignment)}>
              <Avatar src={avatarUrl(operatorId)} alt="" />
              <span>
                <small>{assignment.blockPublicId || (assignment.blockId ? `Block ${assignment.blockId}` : "Unblocked trip")}</small>
                <strong>{player?.displayName || assignment.operatorUsername || player?.username || `User ${operatorId}`}</strong>
                <span>{assignment.routeCode ? `Route ${assignment.routeCode}` : "Route pending"} · {formatLocalTime(assignment.expectedDepartureAt || assignment.createdAt)}</span>
              </span>
              <span className={`timetable-recent-blocks__state is-${state}`}><UserRoundCheck size={12} /> {assignment.releasedAt ? attentionReasonLabel(assignment.releaseReason) || "Released" : String(assignment.status).replace(/_/g, " ")}</span>
              <ChevronRight size={14} />
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function TimetableWorkspace({
  shiftId,
  serverKey,
  stale,
  players,
  avatarUrl,
  onOpenPlayer,
  onAuthRequired,
  focus = null,
  presence,
  recoveryPending = false,
  onRecoverRoute,
}: TimetableWorkspaceProps) {
  const { theme } = useTheme();
  const { timeZone, label: timeZoneLabel, abbreviation } = useAccountTimeZone();
  const [timetable, setTimetable] = useState<ShiftDispatchTimetable | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<GroupKey>("active");
  const [routeFilter, setRouteFilter] = useState("all");
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [selectedTripDetail, setSelectedTripDetail] = useState<ShiftTimetableTrip | null>(null);
  const [selectedBlockDetail, setSelectedBlockDetail] = useState<Awaited<ReturnType<typeof getShiftDispatchTimetableBlock>> | null>(null);
  const [selectedBlockRequestId, setSelectedBlockRequestId] = useState<string | null>(null);
  const [blockDetailError, setBlockDetailError] = useState<string | null>(null);
  const [operation, setOperation] = useState<Operation | null>(null);
  const [operationPending, setOperationPending] = useState(false);
  const [fullResetTarget, setFullResetTarget] = useState<{ userId: number; name: string } | null>(null);
  const [planEditorOpen, setPlanEditorOpen] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const pollRunningRef = useRef(false);
  const detailRequestSequenceRef = useRef(0);
  const handledFocusNonceRef = useRef<number | null>(null);
  const selectedBlockRequestIdRef = useRef<string | null>(null);

  const load = useCallback(async (initial = false) => {
    if (pollRunningRef.current) return;
    pollRunningRef.current = true;
    if (initial) setLoading(true);
    try {
      const next = await getShiftDispatchTimetable(shiftId);
      next.trips = supportedTrips(next.trips || []);
      setTimetable(next);
      setError(null);
    } catch (nextError) {
      if (nextError instanceof ShiftApiError && nextError.status === 401) onAuthRequired();
      setError(nextError instanceof Error ? nextError.message : "Timetable service could not be reached.");
    } finally {
      pollRunningRef.current = false;
      if (initial) setLoading(false);
    }
  }, [onAuthRequired, shiftId]);

  useEffect(() => {
    void load(true);
    const interval = window.setInterval(() => void load(false), 5_000);
    return () => window.clearInterval(interval);
  }, [load]);

  useEffect(() => {
    const interval = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 5_000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const tripsById = useMemo(() => new Map((timetable?.trips || []).map((trip) => [String(trip.id), trip])), [timetable?.trips]);
  const groups = useMemo(
    () => buildTimetableBoardGroups(timetable?.trips || [], timetable?.blocks || []),
    [timetable?.blocks, timetable?.trips],
  );
  const selectedGroupInfo = GROUPS.find((group) => group.key === selectedGroup)!;
  const groupTrips = useMemo(() => (groups[selectedGroup] || []).map((id) => tripsById.get(String(id))).filter((trip): trip is ShiftTimetableTrip => Boolean(trip)).filter((trip) => routeFilter === "all" || trip.routeFamily === routeFilter).sort((left, right) => Date.parse(left.scheduledDepartureAt) - Date.parse(right.scheduledDepartureAt)), [groups, routeFilter, selectedGroup, tripsById]);
  const summarySelectedTrip = selectedTripId ? tripsById.get(selectedTripId) || null : null;
  const selectedTripFromBlock = selectedTripId ? selectedBlockDetail?.trips.find((trip) => String(trip.id) === selectedTripId) || null : null;
  const selectedTripBase = summarySelectedTrip && selectedTripFromBlock
    ? mergeTimetableTripDetail(summarySelectedTrip, selectedTripFromBlock)
    : summarySelectedTrip || selectedTripFromBlock;
  const selectedTrip = selectedTripBase ? mergeTimetableTripDetail(selectedTripBase, selectedTripDetail) : null;
  const blockById = useMemo(() => {
    const next = new Map<string, ShiftTimetableBlock>();
    (timetable?.blocks || []).forEach((block) => {
      next.set(String(block.id), block);
      if (block.publicId) next.set(block.publicId, block);
    });
    return next;
  }, [timetable?.blocks]);
  const blockForTrip = useCallback((trip: ShiftTimetableTrip | null | undefined) => {
    if (!trip) return null;
    return blockById.get(timetableBlockKey(trip)) || (trip.blockPublicId ? blockById.get(String(trip.blockPublicId)) : null) || null;
  }, [blockById]);
  const summarySelectedBlock = blockForTrip(summarySelectedTrip);
  const selectedBlock = selectedBlockDetail?.block || summarySelectedBlock;
  const selectedBlockTrips = useMemo(
    () => selectedBlockDetail && selectedBlock && String(selectedBlockDetail.block.id) === String(selectedBlock.id)
      ? [...selectedBlockDetail.trips].sort((left, right) => Date.parse(left.scheduledDepartureAt) - Date.parse(right.scheduledDepartureAt))
      : tripsForTimetableBlock(timetable?.trips || [], selectedBlock),
    [selectedBlock, selectedBlockDetail, timetable?.trips],
  );
  const playerById = useMemo(() => new Map(players.map((player) => [player.userId, player])), [players]);
  const presenceById = useMemo(() => new Map(presence.map((player) => [Number(player.robloxUserId), player])), [presence]);
  const serviceState = timetable?.service.status || "not_started";
  const canStart = Boolean(timetable && ["published", "not_started"].includes(serviceState) && !stale && timetable.freshness !== "stale");

  const requestSelectedBlock = useCallback((blockId: string | number | null | undefined) => {
    if (blockId === null || blockId === undefined || String(blockId).trim() === "") return;
    const normalized = String(blockId);
    if (selectedBlockRequestIdRef.current === normalized) return;
    selectedBlockRequestIdRef.current = normalized;
    setSelectedBlockRequestId(normalized);
    setSelectedBlockDetail(null);
    setBlockDetailError(null);
  }, []);

  const closeTripInspector = useCallback(() => {
    selectedBlockRequestIdRef.current = null;
    setSelectedTripId(null);
    setSelectedTripDetail(null);
    setSelectedBlockRequestId(null);
    setSelectedBlockDetail(null);
    setBlockDetailError(null);
  }, []);

  useEffect(() => {
    setSelectedTripId(null);
    setSelectedTripDetail(null);
    setSelectedBlockDetail(null);
    setSelectedBlockRequestId(null);
    setBlockDetailError(null);
    selectedBlockRequestIdRef.current = null;
  }, [serverKey, shiftId]);

  useEffect(() => {
    const existsInBlock = Boolean(selectedBlockDetail?.trips.some((trip) => String(trip.id) === selectedTripId));
    const blockDetailPending = Boolean(selectedBlockRequestId && !selectedBlockDetail && !blockDetailError && !stale);
    if (selectedTripId && timetable && !tripsById.has(selectedTripId) && !existsInBlock && !blockDetailPending) {
      setSelectedTripId(null);
      setSelectedTripDetail(null);
    }
  }, [blockDetailError, selectedBlockDetail?.trips, selectedBlockRequestId, selectedTripId, stale, timetable, tripsById]);

  const selectTripInBoard = useCallback((trip: ShiftTimetableTrip) => {
    setSelectedTripId(String(trip.id));
    setRouteFilter(trip.routeFamily || "all");
    const block = blockForTrip(trip);
    requestSelectedBlock(block?.id ?? trip.blockDatabaseId ?? trip.blockId ?? null);
    const priority: GroupKey[] = ["active", "attention", "needsOperator", "upcoming", "completed", "missedCancelled"];
    const matchingGroup = priority.find((key) => groups[key].some((id) => String(id) === String(trip.id)));
    if (matchingGroup) setSelectedGroup(matchingGroup);
  }, [blockForTrip, groups, requestSelectedBlock]);

  const openBlock = useCallback((block: ShiftTimetableBlock) => {
    requestSelectedBlock(block.id);
    const trip = representativeTripForBlock(timetable?.trips || [], block);
    if (trip) selectTripInBoard(trip);
    else setSelectedTripId(null);
  }, [requestSelectedBlock, selectTripInBoard, timetable?.trips]);

  useEffect(() => {
    if (!focus || handledFocusNonceRef.current === focus.nonce || !timetable) return;
    let trip = focus.tripId != null ? tripsById.get(String(focus.tripId)) || null : null;
    if (!trip && focus.blockId != null) {
      const block = blockById.get(String(focus.blockId));
      if (block) {
        openBlock(block);
        handledFocusNonceRef.current = focus.nonce;
        return;
      }
      handledFocusNonceRef.current = focus.nonce;
      setSelectedTripId(null);
      requestSelectedBlock(focus.blockId);
      return;
    }
    if (!trip) return;
    handledFocusNonceRef.current = focus.nonce;
    selectTripInBoard(trip);
  }, [blockById, focus, openBlock, requestSelectedBlock, selectTripInBoard, timetable, tripsById]);

  useEffect(() => {
    setSelectedTripDetail(null);
    if (!selectedTripId) return;

    let disposed = false;
    let controller: AbortController | null = null;

    const refreshDetail = async () => {
      controller?.abort();
      controller = new AbortController();
      const requestSequence = ++detailRequestSequenceRef.current;

      try {
        const response = await getShiftDispatchTimetableTrip(shiftId, selectedTripId, {
          signal: controller.signal,
        });
        if (
          !disposed &&
          requestSequence === detailRequestSequenceRef.current &&
          String(response.trip.id) === selectedTripId
        ) {
          setSelectedTripDetail(response.trip);
        }
      } catch (nextError) {
        if (!disposed && requestSequence === detailRequestSequenceRef.current && !isAbortError(nextError)) {
          setError(nextError instanceof Error ? nextError.message : "Trip stop times could not be refreshed.");
        }
      }
    };

    void refreshDetail();
    const interval = window.setInterval(() => void refreshDetail(), 5_000);
    return () => {
      disposed = true;
      controller?.abort();
      detailRequestSequenceRef.current += 1;
      window.clearInterval(interval);
    };
  }, [selectedTripId, serverKey, shiftId]);

  useEffect(() => {
    if (!selectedBlockRequestId || stale) return;
    let disposed = false;
    let controller: AbortController | null = null;

    const refreshBlock = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await getShiftDispatchTimetableBlock(shiftId, selectedBlockRequestId, { signal: controller.signal });
        if (!disposed && selectedBlockRequestIdRef.current === selectedBlockRequestId) {
          setSelectedBlockDetail(response);
          setBlockDetailError(null);
          setSelectedTripId((current) => {
            if (current && response.trips.some((trip) => String(trip.id) === current)) return current;
            const representative = representativeTripForBlock(response.trips, response.block) || response.trips[0] || null;
            return representative ? String(representative.id) : null;
          });
        }
      } catch (nextError) {
        if (!disposed && !isAbortError(nextError) && selectedBlockRequestIdRef.current === selectedBlockRequestId) {
          if (nextError instanceof ShiftApiError && nextError.status === 401) onAuthRequired();
          setBlockDetailError(nextError instanceof Error ? nextError.message : "The complete block schedule could not be refreshed.");
        }
      }
    };

    void refreshBlock();
    const interval = window.setInterval(() => void refreshBlock(), 5_000);
    return () => {
      disposed = true;
      controller?.abort();
      window.clearInterval(interval);
    };
  }, [onAuthRequired, selectedBlockRequestId, shiftId, stale]);

  const applyTimetable = (next: ShiftDispatchTimetable) => {
    next.trips = supportedTrips(next.trips || []);
    setTimetable(next);
    setError(null);
  };

  const startService = async () => {
    if (!timetable || !canStart || operationPending) return;
    setOperationPending(true);
    try {
      await startShiftTimetableService(shiftId, timetable.service.version);
      applyTimetable(await getShiftDispatchTimetable(shiftId));
      setNotice("Service started. The two-hour operating horizon is active.");
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Service could not be started.");
    } finally { setOperationPending(false); }
  };

  const previewRetime = async (values: OperationValues) => {
    if (!operation || operation.type !== "retime") throw new Error("Choose a trip to preview.");
    return previewShiftTimetableTripRetime(shiftId, operation.trip.id, {
      version: operation.trip.version,
      scheduledDepartureAt: values.delayMinutes ? undefined : values.departureAt,
      delaySeconds: values.delayMinutes ? values.delayMinutes * 60 : undefined,
      cascade: true,
    });
  };

  const submitOperation = async (values: OperationValues, confirmConflicts = false) => {
    if (!operation || !timetable) return;
    setOperationPending(true);
    setError(null);
    try {
      let next: ShiftDispatchTimetable;
      if (operation.type === "assign") {
        next = await assignShiftTimetableTrip(shiftId, operation.trip.id, { robloxUserId: values.operatorId!, version: operation.trip.version, note: values.note });
      } else if (operation.type === "reassign") {
        next = await reassignShiftTimetableBlock(shiftId, operation.block.id, { robloxUserId: values.operatorId!, effectiveTripId: String(operation.trip.id), version: operation.block.version, note: values.note });
      } else if (operation.type === "retime") {
        next = await retimeShiftTimetableTrip(shiftId, operation.trip.id, { version: operation.trip.version, scheduledDepartureAt: values.delayMinutes ? undefined : values.departureAt, delaySeconds: values.delayMinutes ? values.delayMinutes * 60 : undefined, cascade: true, confirmConflicts, note: values.note });
      } else if (operation.type === "cancel") {
        next = await cancelShiftTimetableTrip(shiftId, operation.trip.id, { version: operation.trip.version, note: values.note });
      } else if (operation.type === "extra") {
        next = await createExtraShiftTimetableTrip(shiftId, { version: timetable.service.version, routeCode: values.routeCode!, scheduledDepartureAt: values.departureAt!, robloxUserId: values.operatorId, note: values.note });
      } else if (operation.type === "headway") {
        next = await changeShiftTimetableHeadway(shiftId, operation.route.routeFamily, { headwaySeconds: Math.max(120, Number(values.headwayMinutes || 15) * 60), effectiveAt: values.departureAt!, version: operation.route.version ?? timetable.service.version, note: values.note });
      } else if (operation.type === "blockState") {
        next = await setShiftTimetableBlockPaused(shiftId, operation.block.id, operation.paused, { version: operation.block.version, note: values.note });
      } else {
        next = await setShiftTimetableRoutePaused(shiftId, operation.route.routeFamily, operation.paused, { version: operation.route.version ?? timetable.service.version, note: values.note });
      }
      applyTimetable(next);
      setOperation(null);
      setNotice("Timetable control applied and recorded in the audit log.");
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Timetable control failed.");
    } finally { setOperationPending(false); }
  };

  const selectedRouteConfig = timetable?.routeFamilies.find((route) => route.routeFamily === routeFilter) || null;
  const filteredMetricTrips = timetable
    ? timetable.trips.filter((trip) => routeFilter === "all" || trip.routeFamily === routeFilter)
    : [];
  const reliabilityTrips = filteredMetricTrips.filter((trip) => !trip.isExtra && (trip.countsForReliability !== false) && ["completed", "active", "missed"].includes(String(trip.status)));
  const timedTrips = reliabilityTrips.filter((trip) => typeof trip.deviationSeconds === "number" && Number.isFinite(trip.deviationSeconds));
  const filteredSummary = timetable && routeFilter !== "all" ? {
    requiredBuses: selectedRouteConfig?.requiredBuses ?? new Set(filteredMetricTrips.filter((trip) => !trip.isExtra && !["cancelled", "suspended"].includes(String(trip.status))).map((trip) => String(trip.blockDatabaseId || trip.blockId || "")).filter(Boolean)).size,
    activeBuses: new Set(filteredMetricTrips.filter((trip) => ["active", "reserved", "overdue"].includes(String(trip.status))).map((trip) => Number(trip.operatorRobloxUserId || 0)).filter(Boolean)).size,
    onTimePercent: timedTrips.length ? Math.round(timedTrips.filter((trip) => trip.timingState === "on_time").length / timedTrips.length * 1000) / 10 : null,
    averageDeviationSeconds: timedTrips.length ? Math.round(timedTrips.reduce((sum, trip) => sum + Number(trip.deviationSeconds), 0) / timedTrips.length) : null,
    worstDelaySeconds: timedTrips.length ? Math.max(...timedTrips.map((trip) => Number(trip.deviationSeconds))) : null,
    missedTrips: filteredMetricTrips.filter((trip) => trip.status === "missed").length,
    bunchedTrips: filteredMetricTrips.filter((trip) => trip.headwayState === "bunched").length,
    gappedTrips: filteredMetricTrips.filter((trip) => trip.headwayState === "gapped").length,
  } : timetable?.summary || null;
  const plannedHeadway = selectedRouteConfig
    ? selectedRouteConfig.outboundHeadwaySeconds === selectedRouteConfig.inboundHeadwaySeconds
      ? formatDurationSeconds(selectedRouteConfig.headwaySeconds)
      : `${formatDurationSeconds(selectedRouteConfig.outboundHeadwaySeconds)} / ${formatDurationSeconds(selectedRouteConfig.inboundHeadwaySeconds)}`
    : "Multiple";
  const metrics = filteredSummary ? [
    ["Planned headway", plannedHeadway, selectedRouteConfig ? "outbound / inbound" : "route-family schedules"],
    ["Buses", `${filteredSummary.activeBuses}/${filteredSummary.requiredBuses}`, "active / required"],
    ["On time", formatMetric(filteredSummary.onTimePercent, "%"), "confirmed checkpoints"],
    ["Average", formatDeviation(filteredSummary.averageDeviationSeconds), "schedule deviation"],
    ["Worst delay", formatDeviation(filteredSummary.worstDelaySeconds), "current shift"],
    ["Missed", String(filteredSummary.missedTrips), "trips"],
    ["Headways", `${filteredSummary.bunchedTrips} / ${filteredSummary.gappedTrips}`, "bunched / gapped"],
  ] : [];

  return (
    <main className="timetable-workspace">
      <div className="timetable-workspace__inner">
        <header className="timetable-overview">
          <div className="timetable-overview__title"><p>Lower Mystic · {timeZoneLabel} · {abbreviation}</p><h2>Timetables</h2><span>Blocks, timepoints, recovery, and schedule adherence for the active shift.</span></div>
          <div className="timetable-service-clock"><small>Service clock</small><strong>{formatTimeInZone(clock, timeZone, true)}</strong><span>{serviceState.replace(/_/g, " ")} · {timetable?.freshness || (stale ? "stale" : "loading")}</span></div>
          <div className="timetable-overview__actions"><button type="button" className="timetable-button timetable-button--secondary" onClick={() => setPlanEditorOpen(true)} disabled={stale}><FilePenLine size={15} /> Plan & patterns</button><button type="button" className="timetable-button timetable-button--secondary" onClick={() => setOperation({ type: "extra" })} disabled={!timetable || serviceState !== "active" || stale}><Plus size={15} /> Extra</button><button type="button" className="timetable-button timetable-button--primary" onClick={() => void startService()} disabled={!canStart || operationPending}><Play size={15} /> {operationPending && canStart ? "Starting…" : serviceState === "active" ? "Service active" : "Start Service"}</button></div>
        </header>

        {stale ? <div className="timetable-connection-banner"><AlertTriangle size={16} /><div><strong>Live timing is frozen</strong><span>The Lower Mystic heartbeat is stale. Times remain visible for reference; mutations are disabled.</span></div></div> : null}
        {error ? <div className="timetable-error-banner" role="alert"><AlertTriangle size={16} /><span>{error}</span><button type="button" onClick={() => void load(true)}>Retry</button></div> : null}
        {notice ? <div className="timetable-notice" role="status"><CheckCircle2 size={16} />{notice}</div> : null}

        {loading && !timetable ? <section className="timetable-empty-state"><LoaderCircle className="is-spinning" /><h3>Loading timetable</h3><p>Reading the published plan and current rolling service horizon.</p></section> : null}
        {!loading && !timetable ? <section className="timetable-empty-state"><CalendarClock /><h3>No timetable plan available</h3><p>Create and publish a plan before starting scheduled service. No placeholder trips are shown.</p><button type="button" className="timetable-button timetable-button--primary" onClick={() => setPlanEditorOpen(true)}>Open plan editor</button></section> : null}

        {timetable ? <>
          <div className="timetable-metrics-scope"><span>{routeFilter === "all" ? "All route families" : `Route ${routeFilter}`}</span><small>Performance summary updates with the route-family selection below.</small></div>
          <section className="timetable-metrics" aria-label={`${routeFilter === "all" ? "All routes" : `Route ${routeFilter}`} service summary`}>{metrics.map(([label, value, detail]) => <article key={label}><small>{label}</small><strong>{value}</strong><span>{detail}</span></article>)}</section>
          <section className="timetable-route-strip" aria-label="Route family controls">
            <button type="button" className={routeFilter === "all" ? "is-active" : ""} onClick={() => setRouteFilter("all")}><Route size={14} /><span><strong>All routes</strong><small>{timetable.routeFamilies.length} families</small></span></button>
            {timetable.routeFamilies.map((route) => <article key={route.routeFamily} className={route.status === "paused" ? "is-paused" : ""}><button type="button" className={routeFilter === route.routeFamily ? "is-active" : ""} onClick={() => setRouteFilter(route.routeFamily)}><span className="timetable-route-strip__badge">{route.routeFamily}</span><span><strong>{formatDurationSeconds(route.headwaySeconds)} headway</strong><small>{typeof route.requiredBuses === "number" ? route.requiredBuses : "—"} buses · {route.outboundRouteCode}/{route.inboundRouteCode}</small></span></button><div><button type="button" disabled={stale} onClick={() => setOperation({ type: "headway", route })} title="Change future headway"><Clock3 size={13} /></button><button type="button" disabled={stale} onClick={() => setOperation({ type: "routeState", route, paused: route.status !== "paused" })} title={route.status === "paused" ? "Resume route family" : "Pause route family"}>{route.status === "paused" ? <Play size={13} /> : <Pause size={13} />}</button></div></article>)}
          </section>
          <RecentBlockAssignments
            assignments={timetable.recentAssignments || []}
            players={players}
            avatarUrl={avatarUrl}
            onOpenAssignment={(assignment) => {
              const trip = assignment.tripId != null ? tripsById.get(String(assignment.tripId)) || null : null;
              if (trip) {
                selectTripInBoard(trip);
                return;
              }
              const block = assignment.blockId != null ? blockById.get(String(assignment.blockId)) || null : assignment.blockPublicId ? blockById.get(String(assignment.blockPublicId)) || null : null;
              if (block) {
                openBlock(block);
                return;
              }
              if (assignment.blockId != null) {
                setSelectedTripId(null);
                requestSelectedBlock(assignment.blockId);
              }
            }}
          />
          <section className={`timetable-board${selectedTrip ? " has-inspector" : ""}`}>
            <div className="timetable-board__main">
              <nav className="timetable-group-tabs" aria-label="Trip groups">{GROUPS.map((group) => <button type="button" className={selectedGroup === group.key ? "is-active" : ""} key={group.key} onClick={() => setSelectedGroup(group.key)}><span>{group.label}</span><strong>{groups[group.key]?.length || 0}</strong></button>)}</nav>
              <header className="timetable-group-header"><div><h3>{selectedGroupInfo.label}</h3><p>{selectedGroupInfo.description}</p></div><span>{groupTrips.length} shown</span></header>
              <div className="timetable-trip-list">{groupTrips.length ? groupTrips.map((trip) => { const player = playerById.get(Number(trip.operatorRobloxUserId || 0)) || null; const block = blockForTrip(trip); return <TripRow key={trip.id} trip={trip} attentionReason={selectedGroup === "attention" ? block?.attentionReason : null} player={player} selected={String(trip.id) === selectedTripId} avatarUrl={avatarUrl} onSelect={() => selectTripInBoard(trip)} onOpenPlayer={onOpenPlayer} />; }) : <div className="timetable-empty-inline"><CircleGauge /><strong>No trips in this group</strong><span>Change the route filter or choose another operating group.</span></div>}</div>
            </div>
            {selectedTrip ? <TripInspector trip={selectedTrip} block={selectedBlock} blockTrips={selectedBlockTrips} blockAssignments={selectedBlockDetail?.assignments || []} blockDetailError={blockDetailError} disabled={stale} player={playerById.get(Number(selectedTrip.operatorRobloxUserId || 0)) || null} avatarUrl={avatarUrl} onClose={closeTripInspector} onOpenPlayer={onOpenPlayer} onSelectTrip={(tripId) => { const next = tripsById.get(String(tripId)) || selectedBlockDetail?.trips.find((item) => String(item.id) === String(tripId)); if (next) selectTripInBoard(next); }} onOperation={setOperation} recoveryCapabilities={presenceById.get(Number(selectedTrip.operatorRobloxUserId || 0))?.capabilities?.routeRecovery || null} recoveryPending={recoveryPending} onRefreshRoute={() => { const userId = Number(selectedTrip.operatorRobloxUserId || 0); if (userId > 0) onRecoverRoute?.(userId, "refresh"); }} onRequestFullReset={() => { const userId = Number(selectedTrip.operatorRobloxUserId || 0); if (userId > 0) setFullResetTarget({ userId, name: selectedTrip.operatorDisplayName || selectedTrip.operatorUsername || playerById.get(userId)?.displayName || playerById.get(userId)?.username || `User ${userId}` }); }} /> : null}
          </section>
        </> : null}
      </div>

      {operation ? <OperationDialog operation={operation} players={players} pending={operationPending} onClose={() => !operationPending && setOperation(null)} onPreviewRetime={previewRetime} onSubmit={(values, confirmConflicts) => void submitOperation(values, confirmConflicts)} /> : null}
      {fullResetTarget ? createPortal(
        <div className={`timetable-modal-backdrop ${theme === "light" ? "theme-light" : "theme-dark"}`} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !recoveryPending) setFullResetTarget(null); }}>
          <section className="timetable-operation-dialog" role="dialog" aria-modal="true" aria-labelledby="route-recovery-title">
            <header><div><p>Supervisor recovery</p><h3 id="route-recovery-title">Reset {fullResetTarget.name}&apos;s route system?</h3><span>This is a confirmed, audited recovery action.</span></div><button type="button" onClick={() => !recoveryPending && setFullResetTarget(null)} aria-label="Close"><X /></button></header>
            <div className="timetable-operation-dialog__body timetable-recovery-confirmation">
              <AlertTriangle size={24} />
              <div><strong>Full route-system reset</strong><p>The game will temporarily clear the route, reset route progress and route statistics, dismiss the completion screen, refresh the destination board, and reapply the operator&apos;s current timetable assignment.</p></div>
              <p>The worker revalidates the operator, bus, scheduled trip, and block before changing anything. If any target changed, the command fails without applying a partial reset.</p>
            </div>
            <footer><button type="button" className="timetable-button timetable-button--secondary" disabled={recoveryPending} onClick={() => setFullResetTarget(null)}>Keep current state</button><button type="button" className="timetable-button timetable-button--danger" disabled={recoveryPending} onClick={() => { onRecoverRoute?.(fullResetTarget.userId, "full_reset"); setFullResetTarget(null); }}>{recoveryPending ? "Queuing…" : "Confirm full reset"}</button></footer>
          </section>
        </div>,
        document.body,
      ) : null}
      {planEditorOpen ? <TimetablePlanEditor shiftId={shiftId} disabled={stale} onClose={() => setPlanEditorOpen(false)} onChanged={() => void load(false)} /> : null}
      {serverKey && timetable?.serverKey && serverKey !== timetable.serverKey ? <div className="timetable-server-warning"><AlertTriangle /> Timetable data belongs to a replaced server. Refreshing…</div> : null}
    </main>
  );
}
