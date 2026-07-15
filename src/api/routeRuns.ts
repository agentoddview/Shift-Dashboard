import { shiftsConfig } from "../shifts";

export type RouteRunPoint = {
  mapX?: number | null;
  mapY?: number | null;
  x?: number | null;
  z?: number | null;
  ts?: number | null;
  speedMph?: number | null;
};

export type RouteRunSummary = {
  id: string;
  game_slug?: string | null;
  session_id?: number | null;
  route_code: string | null;
  vehicle: string | null;
  started_at: string | null;
  ended_at: string | null;
  duration_s: number | null;
  point_count: number | null;
};

export type RouteRunDetail = RouteRunSummary & {
  user_id: number | null;
  server_id: string | null;
  currentStop: string | null;
  nextStop: string | null;
  points: RouteRunPoint[];
};

export type CurrentRunTrailState = "free-drive" | "routed" | "hidden";

export type CurrentRunSelection = {
  state: CurrentRunTrailState;
  activeRouteRunId: string | null;
  selectedRouteRunId: string | null;
};

const toFiniteNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const toNullableString = (value: unknown): string | null => {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
};

const parsePoint = (value: unknown): RouteRunPoint | null => {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const mapX = toFiniteNumber(row.mapX ?? row.map_x);
  const mapY = toFiniteNumber(row.mapY ?? row.map_y);
  const x = toFiniteNumber(row.x ?? row.worldX ?? row.world_x);
  const z = toFiniteNumber(row.z ?? row.worldZ ?? row.world_z);
  const ts = toFiniteNumber(row.ts ?? row.timestamp);
  const speedMph = toFiniteNumber(row.speedMph ?? row.speed_mph ?? row.speed);
  if (mapX === null && mapY === null && x === null && z === null && ts === null && speedMph === null) {
    return null;
  }
  return { mapX, mapY, x, z, ts, speedMph };
};

const parsePoints = (value: unknown): RouteRunPoint[] => {
  if (!Array.isArray(value)) return [];
  return value.map(parsePoint).filter((point): point is RouteRunPoint => point !== null);
};

export const parseRouteRunLike = (value: unknown): RouteRunDetail | null => {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const id = toNullableString(row.id ?? row.runId ?? row.run_id);
  if (!id) return null;

  const points = parsePoints(row.points ?? row.track_points ?? row.path_points ?? []);
  return {
    id,
    game_slug: toNullableString(row.game_slug ?? row.gameSlug),
    session_id: toFiniteNumber(row.session_id ?? row.sessionId),
    route_code: toNullableString(row.route_code ?? row.routeCode),
    vehicle: toNullableString(row.vehicle),
    started_at: toNullableString(row.started_at ?? row.startedAt),
    ended_at: toNullableString(row.ended_at ?? row.endedAt),
    duration_s: toFiniteNumber(row.duration_s ?? row.durationS),
    point_count: toFiniteNumber(row.point_count ?? row.pointCount) ?? points.length,
    user_id: toFiniteNumber(row.user_id ?? row.userId ?? row.robloxUserId),
    server_id: toNullableString(row.server_id ?? row.serverId),
    currentStop: toNullableString(row.currentStop ?? row.current_stop),
    nextStop: toNullableString(row.nextStop ?? row.next_stop),
    points,
  };
};

const parseRouteRunResponse = (value: unknown): RouteRunDetail | null => {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (row.run) {
    const nested = parseRouteRunLike(row.run);
    if (nested) {
      if (nested.points.length === 0) {
        nested.points = parsePoints(row.points ?? row.track_points);
      }
      return nested;
    }
  }
  return parseRouteRunLike(row);
};

const parseRouteRunsList = (value: unknown): RouteRunSummary[] => {
  const list = Array.isArray(value)
    ? value
    : value && typeof value === "object"
      ? (value as { runs?: unknown; data?: unknown }).runs ??
        (value as { runs?: unknown; data?: unknown }).data
      : [];
  if (!Array.isArray(list)) return [];
  return list
    .map(parseRouteRunLike)
    .filter((run): run is RouteRunDetail => run !== null)
    .map((run) => ({
      id: run.id,
      game_slug: run.game_slug ?? null,
      session_id: run.session_id ?? null,
      route_code: run.route_code,
      vehicle: run.vehicle,
      started_at: run.started_at,
      ended_at: run.ended_at,
      duration_s: run.duration_s,
      point_count: run.point_count,
    }));
};

const normalizeRouteCode = (value: string | number | null | undefined): string | null => {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export const isValidVehicle = (vehicle: string | null | undefined): boolean => {
  if (typeof vehicle !== "string") return false;
  const trimmed = vehicle.trim();
  return trimmed.length > 0 && trimmed !== "N/A" && trimmed !== "Not in Vehicle";
};

export const isFreeDriveRouteCode = (routeCode: string | number | null | undefined): boolean =>
  normalizeRouteCode(routeCode) === "0";

export const isRoutedRouteCode = (routeCode: string | number | null | undefined): boolean => {
  const normalized = normalizeRouteCode(routeCode);
  return normalized !== null && normalized !== "0" && normalized !== "N/A";
};

export const shouldIncludeRunInRouteRunsList = (run: {
  route_code: string | null;
  vehicle: string | null;
}): boolean => isRoutedRouteCode(run.route_code) && isValidVehicle(run.vehicle);

export const resolveCurrentRunSelection = (
  currentRun: RouteRunDetail | null | undefined,
): CurrentRunSelection => {
  if (!currentRun || !isValidVehicle(currentRun.vehicle)) {
    return { state: "hidden", activeRouteRunId: null, selectedRouteRunId: null };
  }
  if (isFreeDriveRouteCode(currentRun.route_code)) {
    return { state: "free-drive", activeRouteRunId: currentRun.id, selectedRouteRunId: null };
  }
  if (isRoutedRouteCode(currentRun.route_code)) {
    return {
      state: "routed",
      activeRouteRunId: currentRun.id,
      selectedRouteRunId: currentRun.id,
    };
  }
  return { state: "hidden", activeRouteRunId: null, selectedRouteRunId: null };
};

async function fetchRouteRunJson(path: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(`${shiftsConfig.shiftsApiUrl}${path}`, {
    credentials: "include",
    cache: "no-store",
    signal,
    headers: { accept: "application/json", "cache-control": "no-store", pragma: "no-cache" },
  });
  if (response.status === 404) return null;

  const text = await response.text();
  if (!response.ok) {
    let message = "";
    try {
      const body = JSON.parse(text) as { message?: unknown; error?: unknown };
      message = typeof body.message === "string" ? body.message : typeof body.error === "string" ? body.error : "";
    } catch {
      message = text;
    }
    throw new Error(message || `Route run request failed with status ${response.status}.`);
  }
  if (!text) throw new Error("Route run request returned an empty response.");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("Route run request returned invalid JSON.");
  }
}

function dispatchPlayerPath(shiftId: string, userId: number) {
  return `/shifts/${encodeURIComponent(shiftId)}/dispatch/players/${encodeURIComponent(userId)}`;
}

export async function getCurrentRouteRun(
  shiftId: string,
  serverId: string,
  userId: number,
  signal?: AbortSignal,
): Promise<RouteRunDetail | null> {
  const params = new URLSearchParams({ serverId });
  const data = await fetchRouteRunJson(
    `${dispatchPlayerPath(shiftId, userId)}/route-run/current?${params.toString()}`,
    signal,
  );
  return parseRouteRunResponse(data);
}

export async function getRouteRuns(
  shiftId: string,
  serverId: string,
  userId: number,
  hours = 24,
  signal?: AbortSignal,
): Promise<RouteRunSummary[]> {
  const params = new URLSearchParams({ serverId, hours: String(hours) });
  const data = await fetchRouteRunJson(
    `${dispatchPlayerPath(shiftId, userId)}/route-runs?${params.toString()}`,
    signal,
  );
  return parseRouteRunsList(data);
}

export async function getRouteRun(
  shiftId: string,
  serverId: string,
  userId: number,
  runId: string,
  signal?: AbortSignal,
): Promise<RouteRunDetail | null> {
  const params = new URLSearchParams({ serverId, userId: String(userId) });
  const data = await fetchRouteRunJson(
    `/shifts/${encodeURIComponent(shiftId)}/dispatch/route-runs/${encodeURIComponent(runId)}?${params.toString()}`,
    signal,
  );
  return parseRouteRunResponse(data);
}
