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
  startedByUserId?: number | string | null;
  endedByUserId?: number | string | null;
  canceledAt?: string | null;
  canceledByUserId?: number | string | null;
  cancelReason?: string | null;
  discord?: {
    announcement?: ShiftDiscordMessage | null;
    followup?: ShiftDiscordMessage | null;
    closing?: ShiftDiscordMessage | null;
    rsvpCount?: number;
  } | null;
  server?: ShiftServerState | null;
};

export type ShiftServerState = {
  id?: number | string;
  shiftId?: string;
  status?: string | null;
  targetPlaceId?: string | null;
  ready?: boolean;
  hubRoutingAvailable?: boolean;
  heartbeatAt?: string | null;
  lastPlayerCount?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
};

export type ShiftDiscordMessage = {
  id?: number | string;
  type?: "announcement" | "followup" | "closing" | string;
  guildId?: string | null;
  channelId?: string | null;
  messageId?: string | null;
  url?: string | null;
  postStatus?: "pending" | "posted" | "failed" | string;
  renderStatus?: "pending" | "rendered" | "failed" | "fallback_embed" | string;
  errorMessage?: string | null;
  postedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  lastSyncedAt?: string | null;
};

export type CurrentShiftResponse = {
  hasCurrentShift: boolean;
  currentType?: string | null;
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
  activeShiftPresence?: ShiftPlayerPresence | null;
  activeServer?: ShiftServerState | null;
  currentShift: CurrentShift | null;
  nextScheduledShift?: CurrentShift | null;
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

export type ShiftPlayerPresence = {
  shiftId?: string;
  serverId?: number | string | null;
  robloxUserId?: number | string | null;
  username?: string | null;
  displayName?: string | null;
  role?: string | null;
  team?: string | null;
  teamColor?: string | null;
  rank?: string | null;
  groupRank?: number | string | null;
  routeCode?: string | null;
  vehicle?: string | null;
  bus?: string | null;
  currentStopCode?: string | null;
  speedMph?: number | null;
  miles?: number | null;
  cash?: number | null;
  stopsServed?: number | null;
  freedriveEnabled?: boolean | null;
  availableRoutes?: ShiftAvailableRoute[];
  awaitingRouteAssignment?: boolean | null;
  routeAssignmentReady?: boolean | null;
  routeAssignment?: ShiftRouteAssignment | null;
  conversation?: ShiftConversationSummary | null;
  status?: string | null;
  position?: Record<string, number> | null;
  joinedAt?: string | null;
  lastSeenAt?: string | null;
  updatedAt?: string | null;
};

export type ShiftAvailableRoute = {
  code: string;
  label: string;
  direction?: string | null;
  description?: string | null;
};

export type ShiftRouteAssignmentStatus =
  | "pending"
  | "picked_up"
  | "succeeded"
  | "failed"
  | "skipped"
  | "expired"
  | "cancelled";

export type ShiftRouteAssignment = {
  batchId: string;
  status: ShiftRouteAssignmentStatus;
  robloxUserId: number;
  routeCode: string | null;
  expectedVehicle?: string | null;
  expectedBus?: string | null;
  issuedAt?: string | null;
  expiresAt?: string | null;
  acknowledgedAt?: string | null;
  failureCode?: string | null;
  failureMessage?: string | null;
};

export type ShiftBusPresence = {
  shiftId?: string;
  serverId?: number | string | null;
  vehicleId: string;
  vehicleName?: string | null;
  vehicleType?: string | null;
  routeCode?: string | null;
  operatorRobloxUserId?: number | string | null;
  operatorUsername?: string | null;
  status?: string | null;
  speedMph?: number | null;
  team?: string | null;
  mode?: string | null;
  position?: Record<string, number> | null;
  lastSeenAt?: string | null;
  updatedAt?: string | null;
};

export type ShiftLiveState = {
  shift: CurrentShift;
  server?: ShiftServerState | null;
  players: ShiftPlayerPresence[];
  buses: ShiftBusPresence[];
  counts?: {
    players?: number;
    buses?: number;
  };
  staleSeconds?: {
    players?: number;
    buses?: number;
  };
  lastUpdatedAt?: string | null;
};

export type ShiftDispatchAvailability = "no_shift" | "starting" | "online" | "stale";

export type ShiftDispatchServer = ShiftServerState & {
  robloxJobId?: string | null;
  serverKey?: string | null;
  online?: boolean;
  heartbeatAgeSeconds?: number | null;
};

export type ShiftBusCatalogVariant = {
  variantName: string;
  displayName: string;
  modelName: string;
  previewKey: string;
};

export type ShiftBusCatalogVehicle = {
  vehicleName: string;
  displayName: string;
  variantCount: number;
  variants: ShiftBusCatalogVariant[];
};

export type ShiftPlayerActionName =
  | "teleport_self_to_player"
  | "bring_player_to_self"
  | "spawn_bus"
  | "set_team"
  | "kick";

export type ShiftPlayerActionStatus = ShiftRouteAssignmentStatus;

export type ShiftPlayerActionCommand = {
  batchId: string;
  action: ShiftPlayerActionName;
  status: ShiftPlayerActionStatus;
  targetRobloxUserId: number;
  targetUsername?: string | null;
  actor?: {
    userId?: number | string | null;
    robloxUserId?: number | string | null;
    discordUserId?: string | null;
    username?: string | null;
  } | null;
  reason?: string | null;
  team?: "Bus Operator" | "Passenger" | "Transit Police" | null;
  vehicle?: {
    vehicleName: string | null;
    variantName: string | null;
    modelName: string | null;
    replaceExisting: boolean;
  } | null;
  issuedAt?: string | null;
  expiresAt?: string | null;
  acknowledgedAt?: string | null;
  resultCode?: string | null;
  resultMessage?: string | null;
  error?: string | null;
};

export type ShiftPlayerActionRequest =
  | { action: "teleport_self_to_player" }
  | { action: "bring_player_to_self" }
  | {
      action: "spawn_bus";
      vehicleName: string;
      variantName: string;
      replaceExisting: boolean;
    }
  | { action: "set_team"; team: "Bus Operator" | "Passenger" | "Transit Police" }
  | { action: "kick"; reason?: string };

export type ShiftConversationMessageKind = "message" | "warning" | "alert";
export type ShiftConversationDeliveryStatus =
  | "creating"
  | "stored"
  | "queued"
  | "delivered"
  | "failed"
  | "expired";

export type ShiftConversationMessage = {
  id: number;
  conversationId: number;
  shiftId: string;
  clientMessageId: string;
  senderKind: "dispatcher" | "operator";
  senderUserId?: number | null;
  senderRobloxUserId: number;
  senderUsername?: string | null;
  senderDisplayName?: string | null;
  kind: ShiftConversationMessageKind;
  text: string;
  replyToMessageId?: number | null;
  replyTo?: {
    id: number;
    senderKind: "dispatcher" | "operator";
    senderRobloxUserId: number;
    senderUsername?: string | null;
    kind: ShiftConversationMessageKind;
    text: string;
  } | null;
  deliveryBatchId?: string | null;
  deliveryStatus: ShiftConversationDeliveryStatus;
  deliveryResultCode?: string | null;
  deliveryError?: string | null;
  deliveredAt?: string | null;
  createdAt: string;
};

export type ShiftConversationSummary = {
  id: number;
  shiftId: string;
  operatorRobloxUserId: number;
  operatorUsername?: string | null;
  operatorDisplayName?: string | null;
  operatorOnline?: boolean;
  unreadCount: number;
  hasUnreadAlert: boolean;
  lastReadMessageId?: number;
  lastMessage?: ShiftConversationMessage | null;
  createdAt: string;
  updatedAt: string;
};

export type ShiftConversationFeed = {
  nextAfterId: number;
  messages: ShiftConversationMessage[];
  conversations: ShiftConversationSummary[];
  unreadTotal: number;
};

export type ShiftConversationThread = {
  conversation: {
    id: number;
    shiftId: string;
    operatorRobloxUserId: number;
    operatorUsername?: string | null;
    operatorDisplayName?: string | null;
    createdAt: string;
    updatedAt: string;
  } | null;
  summary: ShiftConversationSummary | null;
  messages: ShiftConversationMessage[];
  hasMore: boolean;
};

export type ShiftDispatchState = {
  availability: ShiftDispatchAvailability;
  shift: CurrentShift | null;
  server: ShiftDispatchServer | null;
  players: ShiftPlayerPresence[];
  buses: ShiftBusPresence[];
  counts: {
    players: number;
    buses: number;
  };
  staleSeconds?: {
    server?: number;
    players?: number;
    buses?: number;
  };
  lastUpdatedAt?: string | null;
  hubDeepLink?: string | null;
  routeAssignments?: ShiftRouteAssignment[];
  conversations?: ShiftConversationSummary[];
  conversationUnreadTotal?: number;
  actionContext?: {
    actorRobloxUserId: number | null;
    actorPresent: boolean;
    actorUsername?: string | null;
    actorDisplayName?: string | null;
    teams: Array<"Bus Operator" | "Passenger" | "Transit Police">;
  };
  busCatalog?: ShiftBusCatalogVehicle[];
};

export type ShiftDispatchEvent = {
  id: number;
  gameSlug: string;
  serverId: string | null;
  robloxUserId: number;
  playerId: number | null;
  sessionId: number | null;
  username: string | null;
  displayName: string | null;
  ts: number;
  type: string | null;
  category: "joins" | "leaves" | "cash" | "bus" | "route" | "stop" | "team" | "other";
  value: number | null;
  payload: Record<string, unknown> | null;
  message?: string | null;
  createdAt?: string | null;
};

export type ShiftDispatchEventsResponse = {
  nextAfterId: number;
  events: ShiftDispatchEvent[];
};

export type ShiftPayload = {
  gameSlug: string;
  routes: string[];
  scheduledTimeUtc: string;
  timezone: string;
  notes?: string | null;
  votingEnabled?: boolean;
  minimumVotes?: number | null;
};

type ShiftResponse = {
  shift: CurrentShift;
};

export class ShiftApiError extends Error {
  status: number;
  code: string | null;
  details: unknown;

  constructor(message: string, status: number, code: string | null = null, details: unknown = null) {
    super(message);
    this.name = "ShiftApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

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

function getFriendlyShiftErrorMessage(status: number, body: Record<string, unknown> | null) {
  const code = typeof body?.error === "string" ? body.error : null;
  const message = typeof body?.message === "string" ? body.message : null;

  if (status === 401) return "Please log in with a complete NET account before using shift tools.";
  if (status === 403) return "Your account does not have permission to manage NET Shifts.";
  if (status === 400) return message || "Check the shift details and try again.";
  if (status === 409) return message || "This shift could not be changed because its status changed.";
  return message || `Shift service returned ${status}.`;
}

async function fetchShiftJson<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH";
    body?: unknown;
  } = {},
) {
  let response: Response;

  try {
    response = await fetch(`${shiftsConfig.shiftsApiUrl}${path}`, {
      method: options.method ?? "GET",
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: "include",
    });
  } catch {
    throw new Error("Shift service could not be reached. Check the API deployment and try again.");
  }

  if (!response.ok) {
    let body: Record<string, unknown> | null = null;
    try {
      body = (await response.json()) as Record<string, unknown>;
    } catch {
      // Keep the status-based message when the body is not JSON.
    }
    throw new ShiftApiError(
      getFriendlyShiftErrorMessage(response.status, body),
      response.status,
      typeof body?.error === "string" ? body.error : null,
      body?.details ?? null,
    );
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
    currentType: response.currentType ?? response.shift?.status ?? null,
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
    activeShiftPresence: status.activeShiftPresence ?? null,
    activeServer: status.activeServer ?? null,
    currentShift: status.currentShift ?? null,
    nextScheduledShift: status.nextScheduledShift ?? null,
  };
}

export async function getShift(id: string) {
  const response = await fetchShiftJson<ShiftResponse>(`/shifts/${encodeURIComponent(id)}`);
  return response.shift;
}

export async function getShiftLive(id: string) {
  return fetchShiftJson<ShiftLiveState>(`/shifts/${encodeURIComponent(id)}/live`);
}

export async function getShiftDispatch() {
  return fetchShiftJson<ShiftDispatchState>("/shifts/current/dispatch");
}

export async function getShiftDispatchEvents(
  id: string,
  options: { afterId?: number; limit?: number; seedLatest?: boolean } = {},
) {
  const params = new URLSearchParams({
    afterId: String(Math.max(0, options.afterId ?? 0)),
    limit: String(Math.min(100, Math.max(1, options.limit ?? 50))),
  });
  if (options.seedLatest) params.set("seedLatest", "1");
  return fetchShiftJson<ShiftDispatchEventsResponse>(
    `/shifts/${encodeURIComponent(id)}/dispatch/events?${params.toString()}`,
  );
}

export async function setShiftDispatchBanner(id: string, message: string) {
  return fetchShiftJson<{ ok: boolean }>(`/shifts/${encodeURIComponent(id)}/dispatch/banner`, {
    method: "POST",
    body: { message },
  });
}

export async function assignShiftDispatchRoute(
  id: string,
  robloxUserId: number,
  routeCode: string,
) {
  return fetchShiftJson<{ assignment: ShiftRouteAssignment }>(
    `/shifts/${encodeURIComponent(id)}/dispatch/players/${encodeURIComponent(robloxUserId)}/route-assignment`,
    {
      method: "POST",
      body: { routeCode },
    },
  );
}

export async function getShiftPlayerActions(
  id: string,
  robloxUserId: number,
  limit = 20,
) {
  const params = new URLSearchParams({ limit: String(Math.min(50, Math.max(1, limit))) });
  return fetchShiftJson<{ actions: ShiftPlayerActionCommand[] }>(
    `/shifts/${encodeURIComponent(id)}/dispatch/players/${encodeURIComponent(robloxUserId)}/actions?${params.toString()}`,
  );
}

export async function runShiftPlayerAction(
  id: string,
  robloxUserId: number,
  body: ShiftPlayerActionRequest,
) {
  return fetchShiftJson<{ actionCommand: ShiftPlayerActionCommand }>(
    `/shifts/${encodeURIComponent(id)}/dispatch/players/${encodeURIComponent(robloxUserId)}/actions`,
    { method: "POST", body },
  );
}

export async function getShiftDispatchConversations(
  id: string,
  options: { afterId?: number; limit?: number; seedLatest?: boolean } = {},
) {
  const params = new URLSearchParams({
    afterId: String(Math.max(0, options.afterId ?? 0)),
    limit: String(Math.min(100, Math.max(1, options.limit ?? 50))),
  });
  if (options.seedLatest) params.set("seedLatest", "1");
  return fetchShiftJson<ShiftConversationFeed>(
    `/shifts/${encodeURIComponent(id)}/dispatch/conversations?${params.toString()}`,
  );
}

export async function getShiftPlayerConversation(
  id: string,
  robloxUserId: number,
  options: { beforeId?: number; limit?: number } = {},
) {
  const params = new URLSearchParams({
    limit: String(Math.min(100, Math.max(1, options.limit ?? 50))),
  });
  if (options.beforeId) params.set("beforeId", String(options.beforeId));
  return fetchShiftJson<ShiftConversationThread>(
    `/shifts/${encodeURIComponent(id)}/dispatch/players/${encodeURIComponent(robloxUserId)}/conversation?${params.toString()}`,
  );
}

export async function sendShiftConversationMessage(
  id: string,
  robloxUserId: number,
  body: {
    clientMessageId: string;
    kind: "message" | "warning";
    text: string;
    replyToMessageId?: number | null;
  },
) {
  return fetchShiftJson<{ message: ShiftConversationMessage; idempotent: boolean }>(
    `/shifts/${encodeURIComponent(id)}/dispatch/players/${encodeURIComponent(robloxUserId)}/conversation/messages`,
    { method: "POST", body },
  );
}

export async function markShiftConversationRead(
  id: string,
  robloxUserId: number,
  throughMessageId?: number | null,
) {
  return fetchShiftJson<{ read: { conversationId: number; lastReadMessageId: number } | null }>(
    `/shifts/${encodeURIComponent(id)}/dispatch/players/${encodeURIComponent(robloxUserId)}/conversation/read`,
    { method: "POST", body: { throughMessageId: throughMessageId ?? null } },
  );
}

export async function createShift(payload: ShiftPayload) {
  const response = await fetchShiftJson<ShiftResponse>("/shifts", {
    method: "POST",
    body: payload,
  });
  return response.shift;
}

export async function updateShift(id: string, payload: ShiftPayload) {
  const response = await fetchShiftJson<ShiftResponse>(`/shifts/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: payload,
  });
  return response.shift;
}

export async function cancelShift(id: string) {
  const response = await fetchShiftJson<ShiftResponse>(`/shifts/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
  });
  return response.shift;
}

export async function startShift(id: string) {
  const response = await fetchShiftJson<ShiftResponse>(`/shifts/${encodeURIComponent(id)}/start`, {
    method: "POST",
  });
  return response.shift;
}

export async function endShift(id: string) {
  const response = await fetchShiftJson<ShiftResponse>(`/shifts/${encodeURIComponent(id)}/end`, {
    method: "POST",
  });
  return response.shift;
}
