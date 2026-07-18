import type {
  ShiftTimetableHeadwayState,
  ShiftTimetableTimingState,
  ShiftTimetableTripStatus,
} from "../shifts";

export const TIMING_STATE_LABELS: Record<ShiftTimetableTimingState, string> = {
  ahead: "Ahead",
  on_time: "On time",
  warning: "Running late",
  late: "Late",
  no_data: "No timing data",
};

export const TRIP_STATUS_LABELS: Record<string, string> = {
  scheduled: "Scheduled",
  reserved: "Reserved",
  overdue: "Overdue",
  active: "Active",
  completed: "Completed",
  missed: "Missed",
  cancelled: "Cancelled",
  suspended: "Suspended",
  incomplete: "Incomplete",
  extra: "Extra",
};

export function formatLocalTime(value: string | null | undefined, includeSeconds = false) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    second: includeSeconds ? "2-digit" : undefined,
  }).format(date);
}

export function formatLocalDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatDurationSeconds(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  const total = Math.max(0, Math.round(value));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  return `${seconds}s`;
}

export function formatDeviation(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "N/A";
  const rounded = Math.round(value);
  if (rounded === 0) return "On time";
  const absolute = Math.abs(rounded);
  const minutes = Math.floor(absolute / 60);
  const seconds = absolute % 60;
  const duration = minutes > 0 ? `${minutes}m ${String(seconds).padStart(2, "0")}s` : `${seconds}s`;
  return rounded < 0 ? `−${duration}` : `+${duration}`;
}

export function normalizeTimingState(value: unknown): ShiftTimetableTimingState {
  return value === "ahead" || value === "on_time" || value === "warning" || value === "late"
    ? value
    : "no_data";
}

export function timingStateLabel(value: unknown) {
  return TIMING_STATE_LABELS[normalizeTimingState(value)];
}

export function timetableProgressSourceLabel(value: string | null | undefined) {
  const normalized = String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!normalized) return "Timetable route progress";
  if (["live_progress", "live_stop", "live_reported", "stop_changed", "server_reported"].includes(normalized)) {
    return "Live route report";
  }
  if (["route_progress", "trip_event", "telemetry", "vehicle_telemetry"].includes(normalized)) {
    return "Vehicle route progress";
  }
  if (normalized === "motion") return "Movement-confirmed route progress";
  if (["reconciled", "reconciled_stop", "reconciled_route_progress"].includes(normalized)) {
    return "Reconciled route progress";
  }
  if (["inferred", "inferred_progress", "inferred_departure"].includes(normalized)) {
    return "Inferred route progress";
  }
  if (["exact", "recorded"].includes(normalized)) return "Recorded route progress";
  if (normalized.includes("door")) return "Vehicle service event";
  return normalized
    .replace(/_+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatTimetableProgressSource(
  source: string | null | undefined,
  observedAt?: string | null,
) {
  const label = timetableProgressSourceLabel(source);
  const observed = formatLocalTime(observedAt, true);
  return observed === "—" ? label : `${label} · ${observed}`;
}

export function routeProgressTimingLabel(
  timingState: unknown,
  deviationSeconds: number | null | undefined,
  tripStatus?: string | null,
) {
  if (typeof deviationSeconds === "number" && Number.isFinite(deviationSeconds)) {
    const normalizedState = normalizeTimingState(timingState);
    const label = normalizedState === "no_data" ? "Route progress" : timingStateLabel(normalizedState);
    return `${label} · ${formatDeviation(deviationSeconds)}`;
  }

  const normalizedStatus = String(tripStatus || "").trim().toLowerCase();
  if (normalizedStatus === "active") return "Awaiting route progress";
  if (["scheduled", "reserved", "overdue", "extra"].includes(normalizedStatus)) {
    return "Awaiting route departure";
  }
  return "No route timing yet";
}

export function tripStatusLabel(value: ShiftTimetableTripStatus | string | null | undefined) {
  if (!value) return "Unknown";
  return TRIP_STATUS_LABELS[value] || value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function headwayStateLabel(value: ShiftTimetableHeadwayState | string | null | undefined) {
  if (value === "bunched") return "Bunched";
  if (value === "gapped") return "Service gap";
  if (value === "normal") return "Normal headway";
  return "No headway data";
}

export function secondsUntil(value: string | null | undefined, now = Date.now()) {
  if (!value) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? Math.round((timestamp - now) / 1000) : null;
}
