import type {
  ShiftDispatchTimetable,
  ShiftTimetableBlock,
  ShiftTimetableTrip,
} from "../shifts";

const UNSTARTED_STATUSES = new Set(["scheduled", "reserved", "overdue", "extra"]);
const ACTIVE_STATUSES = new Set(["active", "overdue"]);
const FINISHED_STATUSES = new Set(["completed"]);
const EXCEPTION_STATUSES = new Set(["missed", "cancelled", "incomplete"]);

export function timetableBlockKey(trip: ShiftTimetableTrip) {
  return String(trip.blockDatabaseId ?? trip.blockId ?? `trip:${trip.id}`);
}

export function timetableBlockKeys(block: ShiftTimetableBlock) {
  return [block.id, block.publicId]
    .filter((value): value is string | number => value !== null && value !== undefined && value !== "")
    .map(String);
}

export function tripsForTimetableBlock(
  trips: ShiftTimetableTrip[],
  block: ShiftTimetableBlock | null | undefined,
) {
  if (!block) return [];
  const keys = new Set(timetableBlockKeys(block));
  const explicitTripIds = new Set((block.tripIds || []).map(String));
  return trips
    .filter((trip) => explicitTripIds.has(String(trip.id)) || keys.has(timetableBlockKey(trip)) || (trip.blockPublicId ? keys.has(String(trip.blockPublicId)) : false))
    .sort((left, right) => Date.parse(left.scheduledDepartureAt) - Date.parse(right.scheduledDepartureAt));
}

export function representativeTripForBlock(
  trips: ShiftTimetableTrip[],
  block: ShiftTimetableBlock,
  now = Date.now(),
) {
  const blockTrips = tripsForTimetableBlock(trips, block);
  if (!blockTrips.length) return null;

  const currentId = block.currentTripId == null ? null : String(block.currentTripId);
  const current = currentId ? blockTrips.find((trip) => String(trip.id) === currentId) : null;
  if (current) return current;

  const active = blockTrips.find((trip) => ACTIVE_STATUSES.has(String(trip.status)));
  if (active) return active;

  const next = blockTrips.find((trip) => {
    const departure = Date.parse(trip.scheduledDepartureAt);
    return UNSTARTED_STATUSES.has(String(trip.status)) && Number.isFinite(departure) && departure >= now - 120_000;
  });
  return next || blockTrips[blockTrips.length - 1];
}

function blockLookup(blocks: ShiftTimetableBlock[]) {
  const lookup = new Map<string, ShiftTimetableBlock>();
  blocks.forEach((block) => timetableBlockKeys(block).forEach((key) => lookup.set(key, block)));
  return lookup;
}

function dedupeBlockRepresentatives(trips: ShiftTimetableTrip[]) {
  const byBlock = new Map<string, ShiftTimetableTrip>();
  for (const trip of [...trips].sort((left, right) => Date.parse(left.scheduledDepartureAt) - Date.parse(right.scheduledDepartureAt))) {
    const key = timetableBlockKey(trip);
    if (!byBlock.has(key)) byBlock.set(key, trip);
  }
  return Array.from(byBlock.values()).map((trip) => trip.id);
}

/**
 * Produces board groups from current trip/block state instead of trusting a list
 * that may contain every future trip in the same affected block. Attention and
 * unassigned counts are deliberately block-level operational counts.
 */
export function buildTimetableBoardGroups(
  trips: ShiftTimetableTrip[],
  blocks: ShiftTimetableBlock[],
): ShiftDispatchTimetable["groups"] {
  const chronologicalTrips = [...trips].sort((left, right) => Date.parse(left.scheduledDepartureAt) - Date.parse(right.scheduledDepartureAt));
  const blocksByKey = blockLookup(blocks);
  const blockForTrip = (trip: ShiftTimetableTrip) => blocksByKey.get(timetableBlockKey(trip)) || (trip.blockPublicId ? blocksByKey.get(String(trip.blockPublicId)) : undefined);
  const attentionBlocks = blocks.filter((block) => block.status === "attention" || block.status === "paused");
  const attentionBlockKeys = new Set(attentionBlocks.flatMap(timetableBlockKeys));
  const isAttentionTrip = (trip: ShiftTimetableTrip) => {
    const block = blockForTrip(trip);
    return Boolean(block && timetableBlockKeys(block).some((key) => attentionBlockKeys.has(key)));
  };

  const needsOperatorTrips = chronologicalTrips.filter((trip) => {
    if (Number(trip.operatorRobloxUserId || 0) > 0) return false;
    if (!UNSTARTED_STATUSES.has(String(trip.status))) return false;
    return !isAttentionTrip(trip);
  });

  const attentionRepresentatives = attentionBlocks
    .map((block) => representativeTripForBlock(trips, block))
    .filter((trip): trip is ShiftTimetableTrip => Boolean(trip))
    .map((trip) => trip.id);

  return {
    needsOperator: dedupeBlockRepresentatives(needsOperatorTrips),
    active: chronologicalTrips
      .filter((trip) => ACTIVE_STATUSES.has(String(trip.status)) && Number(trip.operatorRobloxUserId || 0) > 0)
      .map((trip) => trip.id),
    upcoming: chronologicalTrips
      .filter((trip) => ["scheduled", "reserved", "extra"].includes(String(trip.status)))
      .map((trip) => trip.id),
    attention: Array.from(new Set(attentionRepresentatives)),
    completed: chronologicalTrips.filter((trip) => FINISHED_STATUSES.has(String(trip.status))).map((trip) => trip.id),
    missedCancelled: chronologicalTrips.filter((trip) => EXCEPTION_STATUSES.has(String(trip.status))).map((trip) => trip.id),
  };
}

export function mergeTimetableTripDetail(
  summary: ShiftTimetableTrip,
  detail: ShiftTimetableTrip | null | undefined,
) {
  if (!detail || String(detail.id) !== String(summary.id)) return summary;
  // The detail endpoint carries the live reconciled fields and stop observations.
  // It must win over the independently-polled board summary.
  return {
    ...summary,
    ...detail,
    stops: detail.stops ?? summary.stops,
  };
}

export function attentionReasonLabel(value: string | null | undefined) {
  const normalized = String(value || "").trim().toLowerCase();
  const labels: Record<string, string> = {
    operator_left: "Operator left Lower Mystic",
    operator_disconnected: "Operator disconnected",
    vehicle_changed: "Operator changed vehicles",
    route_controller_not_ready: "Route controller is not ready",
    worker_rejected: "In-game assignment failed",
    dispatcher_paused: "Paused by Dispatch",
    missed_trip: "Trip was missed",
  };
  return labels[normalized] || (normalized ? normalized.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : null);
}
