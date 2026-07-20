export const DEFAULT_TIME_ZONE = "America/New_York";
export const EASTERN_TIME_ZONE = DEFAULT_TIME_ZONE;

export type TimeZoneCatalogEntry = {
  id: string;
  label: string;
  abbreviation: string;
  offset: string;
  searchText: string;
};

export type ZonedDateTimeResolution = {
  date: Date | null;
  candidates: Date[];
  status: "valid" | "ambiguous" | "nonexistent" | "invalid";
  message: string | null;
};

const COMMON_TIME_ZONE_LABELS: Record<string, string> = {
  "America/New_York": "Eastern Time",
  "America/Chicago": "Central Time",
  "America/Denver": "Mountain Time",
  "America/Phoenix": "Arizona Time",
  "America/Los_Angeles": "Pacific Time",
  "America/Anchorage": "Alaska Time",
  "Pacific/Honolulu": "Hawaii Time",
  UTC: "Coordinated Universal Time",
};

export const COMMON_TIME_ZONE_IDS = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "UTC",
] as const;

let activeDisplayTimeZone = DEFAULT_TIME_ZONE;

export function isValidTimeZone(value: string | null | undefined) {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimeZone(value: string | null | undefined) {
  return isValidTimeZone(value) ? String(value) : DEFAULT_TIME_ZONE;
}

export function setActiveDisplayTimeZone(value: string | null | undefined) {
  activeDisplayTimeZone = normalizeTimeZone(value);
}

export function getActiveDisplayTimeZone() {
  return activeDisplayTimeZone;
}

function cityLabel(timeZone: string) {
  const parts = timeZone.split("/").map((part) => part.replace(/_/g, " "));
  if (parts.length === 1) return parts[0];
  return `${parts.at(-1)} · ${parts.slice(0, -1).join(" / ")}`;
}

export function getTimeZoneLabel(timeZone: string | null | undefined) {
  const normalized = normalizeTimeZone(timeZone);
  return COMMON_TIME_ZONE_LABELS[normalized] || cityLabel(normalized);
}

function getTimeZoneNamePart(
  timeZone: string,
  date: Date,
  timeZoneName: "short" | "longOffset",
) {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName })
      .formatToParts(date)
      .find((part) => part.type === "timeZoneName")?.value || "";
  } catch {
    return "";
  }
}

export function getTimeZoneAbbreviation(timeZone: string | null | undefined, at: Date | string = new Date()) {
  const normalized = normalizeTimeZone(timeZone);
  const date = at instanceof Date ? at : new Date(at);
  if (Number.isNaN(date.getTime())) return normalized === "UTC" ? "UTC" : "";
  return getTimeZoneNamePart(normalized, date, "short") || (normalized === "UTC" ? "UTC" : normalized);
}

export function getTimeZoneOffsetLabel(timeZone: string | null | undefined, at: Date | string = new Date()) {
  const normalized = normalizeTimeZone(timeZone);
  const date = at instanceof Date ? at : new Date(at);
  if (Number.isNaN(date.getTime())) return "";
  const offset = getTimeZoneNamePart(normalized, date, "longOffset");
  if (!offset || offset === "GMT") return "UTC";
  return offset.replace(/^GMT/, "UTC");
}

export function getTimeZoneContextLabel(timeZone: string | null | undefined, at: Date | string = new Date()) {
  const normalized = normalizeTimeZone(timeZone);
  const abbreviation = getTimeZoneAbbreviation(normalized, at);
  return `${getTimeZoneLabel(normalized)}${abbreviation ? ` · ${abbreviation}` : ""}`;
}

export function formatTimeInZone(
  value: Date | string | number,
  timeZone = getActiveDisplayTimeZone(),
  includeSeconds = false,
) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    timeZone: normalizeTimeZone(timeZone),
    hour: "numeric",
    minute: "2-digit",
    second: includeSeconds ? "2-digit" : undefined,
  }).format(date);
}

export function formatDateTimeInZone(
  value: Date | string | number,
  timeZone = getActiveDisplayTimeZone(),
  options?: Intl.DateTimeFormatOptions,
) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    timeZone: normalizeTimeZone(timeZone),
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    ...options,
  }).format(date);
}

function wallClockParts(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  return Object.fromEntries(parts.map((part) => [part.type, part.value])) as Record<string, string>;
}

function offsetAt(value: Date, timeZone: string) {
  const parts = wallClockParts(value, timeZone);
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - value.getTime();
}

function parseWallClock(dateValue: string, timeValue: string) {
  const match = `${dateValue}T${timeValue}`.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  const values = [year, month, day, hour, minute].map(Number);
  if (values.some((value) => !Number.isFinite(value))) return null;
  const [y, m, d, h, min] = values;
  if (m < 1 || m > 12 || d < 1 || d > 31 || h < 0 || h > 23 || min < 0 || min > 59) return null;
  const calendarDate = new Date(Date.UTC(y, m - 1, d));
  if (
    calendarDate.getUTCFullYear() !== y
    || calendarDate.getUTCMonth() !== m - 1
    || calendarDate.getUTCDate() !== d
  ) return null;
  return { year: y, month: m, day: d, hour: h, minute: min };
}

function matchesWallClock(candidate: Date, target: ReturnType<typeof parseWallClock>, timeZone: string) {
  if (!target) return false;
  const parts = wallClockParts(candidate, timeZone);
  return Number(parts.year) === target.year && Number(parts.month) === target.month && Number(parts.day) === target.day
    && Number(parts.hour) === target.hour && Number(parts.minute) === target.minute;
}

export function resolveZonedDateTime(dateValue: string, timeValue: string, timeZone: string): ZonedDateTimeResolution {
  const target = parseWallClock(dateValue, timeValue);
  if (!target || !isValidTimeZone(timeZone)) {
    return { date: null, candidates: [], status: "invalid", message: "Enter a valid date, time, and timezone." };
  }

  const utcGuess = Date.UTC(target.year, target.month - 1, target.day, target.hour, target.minute);
  const probes = [-370, -185, -2, -1, 0, 1, 2, 185, 370].map((days) => new Date(utcGuess + days * 86_400_000));
  const offsets = [...new Set(probes.map((probe) => offsetAt(probe, timeZone)))];
  const candidates = offsets
    .map((offset) => new Date(utcGuess - offset))
    .filter((candidate) => matchesWallClock(candidate, target, timeZone))
    .filter((candidate, index, values) => values.findIndex((value) => value.getTime() === candidate.getTime()) === index)
    .sort((a, b) => a.getTime() - b.getTime());

  if (!candidates.length) {
    return {
      date: null,
      candidates,
      status: "nonexistent",
      message: "That local time does not exist because the clock moves forward. Choose another time.",
    };
  }

  if (candidates.length > 1) {
    return {
      date: candidates[0],
      candidates,
      status: "ambiguous",
      message: "That local time occurs twice because the clock moves back. The first occurrence will be used.",
    };
  }

  return { date: candidates[0], candidates, status: "valid", message: null };
}

export function resolveDateTimeLocal(value: string, timeZone = getActiveDisplayTimeZone()) {
  const [dateValue = "", timeValue = ""] = value.split("T");
  return resolveZonedDateTime(dateValue, timeValue, timeZone);
}

export function toDateTimeLocalValue(value: Date | string | number | null | undefined, timeZone = getActiveDisplayTimeZone()) {
  const date = value == null ? new Date(Date.now() + 10 * 60_000) : value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = wallClockParts(date, normalizeTimeZone(timeZone));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function getFallbackTimeZoneIds() {
  const supportedValuesOf = (Intl as typeof Intl & { supportedValuesOf?: (key: "timeZone") => string[] }).supportedValuesOf;
  const supported = supportedValuesOf ? supportedValuesOf("timeZone") : [];
  return [...new Set([DEFAULT_TIME_ZONE, ...COMMON_TIME_ZONE_IDS, ...supported])];
}

export function createTimeZoneCatalogEntry(timeZone: string, at: Date | string = new Date()): TimeZoneCatalogEntry {
  const id = normalizeTimeZone(timeZone);
  const label = getTimeZoneLabel(id);
  const abbreviation = getTimeZoneAbbreviation(id, at);
  const offset = getTimeZoneOffsetLabel(id, at);
  return {
    id,
    label,
    abbreviation,
    offset,
    searchText: `${id} ${label} ${abbreviation} ${offset}`.toLocaleLowerCase(),
  };
}
