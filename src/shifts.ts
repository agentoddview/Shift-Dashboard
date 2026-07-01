export type ShiftFeatureFlags = {
  singleActiveShift?: boolean;
  schedulingApi?: boolean;
  discordAnnouncements?: boolean;
  hubRouting?: boolean;
  reservedServers?: boolean;
  gameIngest?: boolean;
  [key: string]: boolean | undefined;
};

export type ShiftGame = {
  id: string;
  name: string;
  enabled?: boolean;
  hubPlaceId?: string | null;
  targetPlaceId?: string | null;
  routes: string[];
};

export type ShiftConfig = {
  hubPlaceId: string | null;
  hubDeepLink: string | null;
  games: ShiftGame[];
  featureFlags: ShiftFeatureFlags;
};

export type CurrentShift = {
  id: string;
  status: string;
  game: {
    id: string;
    name: string;
    targetPlaceId?: string | null;
    routes?: string[];
  };
  routes: string[];
  scheduledStartAt?: string | null;
  timezone?: string | null;
  notes?: string | null;
  host?: {
    userId?: number | string | null;
    robloxUserId?: number | string | null;
    discordUserId?: string | null;
  } | null;
  voting?: {
    enabled?: boolean;
    minAttendance?: number | null;
    attendanceDeadlineAt?: string | null;
  } | null;
  createdAt?: string;
  updatedAt?: string;
  startedAt?: string | null;
  endedAt?: string | null;
  canceledAt?: string | null;
};

export type CurrentShiftResponse = {
  hasCurrentShift: boolean;
  shift: CurrentShift | null;
};

export type ShiftPermissions = {
  hasRoblox?: boolean;
  hasDiscord?: boolean;
  canAccessShifts?: boolean;
  canManageShifts?: boolean;
  [key: string]: boolean | undefined;
};

export type MyShiftStatus = {
  loggedIn: boolean;
  hasRoblox: boolean;
  hasDiscord: boolean;
  canAccessShifts: boolean;
  canManageShifts: boolean;
  confirmedInActiveShiftServer: boolean;
  currentShift: CurrentShift | null;
  user?: {
    robloxUserId?: number | string | null;
    username?: string | null;
    displayName?: string | null;
    discordUserId?: string | null;
    discordUsername?: string | null;
    discordDisplayName?: string | null;
  } | null;
  permissions?: ShiftPermissions;
};

const shiftsApiUrl = (
  import.meta.env.VITE_SHIFTS_API_URL ||
  import.meta.env.VITE_ACCOUNTS_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  "https://api.netransit.net"
).replace(/\/+$/, "");

export const shiftsConfig = {
  shiftsApiUrl,
};

function makeHubDeepLink(placeId: string | null) {
  return placeId ? `roblox://placeId=${encodeURIComponent(placeId)}` : null;
}

function asStringOrNull(value: unknown) {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim();
  return normalized.length > 0 ? normalized : null;
}

function asStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => String(item).trim())
    .filter((item) => item.length > 0);
}

function normalizeShiftGame(rawGame: unknown): ShiftGame | null {
  if (!rawGame || typeof rawGame !== "object") return null;

  const game = rawGame as Record<string, unknown>;
  const id = asStringOrNull(game.id);
  const name = asStringOrNull(game.name);
  const routes = asStringArray(game.routes);

  if (!id || !name || routes.length === 0) return null;

  return {
    id,
    name,
    enabled: game.enabled === undefined ? true : Boolean(game.enabled),
    hubPlaceId: asStringOrNull(game.hubPlaceId),
    targetPlaceId: asStringOrNull(game.targetPlaceId),
    routes,
  };
}

function normalizeShiftConfig(rawConfig: unknown): ShiftConfig {
  const config = (rawConfig && typeof rawConfig === "object" ? rawConfig : {}) as Record<string, unknown>;
  const hubPlaceId = asStringOrNull(config.hubPlaceId);
  const hubDeepLink = asStringOrNull(config.hubDeepLink) ?? makeHubDeepLink(hubPlaceId);
  const games = Array.isArray(config.games)
    ? config.games.map(normalizeShiftGame).filter((game): game is ShiftGame => Boolean(game))
    : [];
  const featureFlags =
    config.featureFlags && typeof config.featureFlags === "object"
      ? (config.featureFlags as ShiftFeatureFlags)
      : {};

  return {
    hubPlaceId,
    hubDeepLink,
    games,
    featureFlags,
  };
}

async function fetchShiftJson<T>(path: string) {
  let response: Response;

  try {
    response = await fetch(`${shiftsConfig.shiftsApiUrl}${path}`, {
      credentials: "include",
    });
  } catch {
    throw new Error("Shift service could not be reached. Check the API deployment and try again.");
  }

  if (!response.ok) {
    let errorMessage = `Shift service returned ${response.status}.`;
    try {
      const body = await response.json();
      if (body?.error) {
        errorMessage = `Shift service returned ${response.status}: ${body.error}.`;
      }
    } catch {
      // Keep the status-based message when the body is not JSON.
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as T;
}

export async function getShiftConfig() {
  const rawConfig = await fetchShiftJson<unknown>("/shifts/config");
  return normalizeShiftConfig(rawConfig);
}

export async function getCurrentShift() {
  const response = await fetchShiftJson<CurrentShiftResponse>("/shifts/current");
  return {
    hasCurrentShift: Boolean(response.hasCurrentShift && response.shift),
    shift: response.shift ?? null,
  };
}

export async function getMyShiftStatus() {
  const status = await fetchShiftJson<MyShiftStatus>("/shifts/me/status");
  return {
    ...status,
    loggedIn: Boolean(status.loggedIn),
    hasRoblox: Boolean(status.hasRoblox),
    hasDiscord: Boolean(status.hasDiscord),
    canAccessShifts: Boolean(status.canAccessShifts),
    canManageShifts: Boolean(status.canManageShifts),
    confirmedInActiveShiftServer: Boolean(status.confirmedInActiveShiftServer),
    currentShift: status.currentShift ?? null,
  };
}
