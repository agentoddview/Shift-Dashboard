import { shiftsConfig } from "../shifts";

export type DispatchTrailPoint = {
  id: number;
  mapX: number;
  mapY: number;
  x: number | null;
  z: number | null;
  ts: number;
  speedMph: number | null;
};

export type DispatchTrailRun = {
  userId: number;
  runId: number;
  routeCode: string;
  vehicle: string | null;
  startedAt: string | null;
  reset: boolean;
  points: DispatchTrailPoint[];
};

export type DispatchTrailsResponse = {
  serverId: string;
  nextAfterPointId: number;
  hasMore: boolean;
  activeRuns: DispatchTrailRun[];
};

const numberOrNull = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

function parsePoint(value: unknown): DispatchTrailPoint | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const id = numberOrNull(row.id);
  const mapX = numberOrNull(row.mapX ?? row.map_x);
  const mapY = numberOrNull(row.mapY ?? row.map_y);
  const ts = numberOrNull(row.ts ?? row.ts_ms);
  if (id === null || mapX === null || mapY === null || ts === null) return null;
  return {
    id,
    mapX,
    mapY,
    x: numberOrNull(row.x ?? row.worldX ?? row.world_x),
    z: numberOrNull(row.z ?? row.worldZ ?? row.world_z),
    ts,
    speedMph: numberOrNull(row.speedMph ?? row.speed_mph),
  };
}

function parseRun(value: unknown): DispatchTrailRun | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const userId = numberOrNull(row.userId ?? row.robloxUserId);
  const runId = numberOrNull(row.runId ?? row.id);
  if (userId === null || runId === null) return null;
  return {
    userId,
    runId,
    routeCode: typeof row.routeCode === "string" ? row.routeCode : "",
    vehicle: typeof row.vehicle === "string" && row.vehicle.trim() ? row.vehicle : null,
    startedAt: typeof row.startedAt === "string" ? row.startedAt : null,
    reset: Boolean(row.reset),
    points: Array.isArray(row.points)
      ? row.points.map(parsePoint).filter((point): point is DispatchTrailPoint => point !== null)
      : [],
  };
}

export async function getDispatchTrails(
  shiftId: string,
  serverId: string,
  afterPointId: number | null,
  signal?: AbortSignal,
): Promise<DispatchTrailsResponse> {
  const params = new URLSearchParams({ serverId });
  if (afterPointId !== null) params.set("afterPointId", String(afterPointId));
  const response = await fetch(
    `${shiftsConfig.shiftsApiUrl}/shifts/${encodeURIComponent(shiftId)}/dispatch/trails?${params.toString()}`,
    {
      credentials: "include",
      cache: "no-store",
      signal,
      headers: { accept: "application/json", "cache-control": "no-store", pragma: "no-cache" },
    },
  );
  const text = await response.text();
  if (!response.ok) {
    let message = "";
    try {
      const body = JSON.parse(text) as { message?: unknown; error?: unknown };
      message =
        typeof body.message === "string"
          ? body.message
          : typeof body.error === "string"
            ? body.error
            : "";
    } catch {
      message = text;
    }
    throw new Error(message || `Trail request failed with status ${response.status}.`);
  }
  const body = JSON.parse(text) as Record<string, unknown>;
  return {
    serverId: typeof body.serverId === "string" ? body.serverId : serverId,
    nextAfterPointId: Math.max(0, numberOrNull(body.nextAfterPointId) || 0),
    hasMore: Boolean(body.hasMore),
    activeRuns: Array.isArray(body.activeRuns)
      ? body.activeRuns.map(parseRun).filter((run): run is DispatchTrailRun => run !== null)
      : [],
  };
}
