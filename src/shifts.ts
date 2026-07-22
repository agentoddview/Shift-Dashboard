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
  capabilities?: {
    routeRecovery?: {
      refresh: boolean;
      fullReset: boolean;
    };
  } | null;
  timetable?: ShiftPlayerTimetableSummary | null;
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
  | "kick"
  | "recover_route_system";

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
  | { action: "kick"; reason?: string }
  | { action: "recover_route_system"; mode: "refresh" }
  | { action: "recover_route_system"; mode: "full_reset"; confirmReset: true };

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

export const LOWER_MYSTIC_TIMETABLE_ROUTE_CODES = [
  "1040",
  "1041",
  "1052",
  "1053",
  "1060",
  "1061",
  "1101",
  "1102",
  "1126",
  "1129",
] as const;

export type LowerMysticTimetableRouteCode =
  (typeof LOWER_MYSTIC_TIMETABLE_ROUTE_CODES)[number];

export type ShiftTimetablePlanStatus = "draft" | "published" | "active" | "closed";
export type ShiftTimetableBlockStatus =
  | "unassigned"
  | "assigned"
  | "active"
  | "attention"
  | "paused"
  | "completed";
export type ShiftTimetableTripStatus =
  | "scheduled"
  | "reserved"
  | "overdue"
  | "active"
  | "completed"
  | "missed"
  | "cancelled"
  | "suspended"
  | "incomplete"
  | "extra";
export type ShiftTimetableTimingState = "ahead" | "on_time" | "warning" | "late" | "no_data";
export type ShiftTimetableHeadwayState = "normal" | "bunched" | "gapped" | "no_data";

export type ShiftPlayerTimetableSummary = {
  blockId?: string | null;
  blockPublicId?: string | null;
  tripId?: string | number | null;
  tripPublicId?: string | null;
  status?: ShiftTimetableTripStatus | string | null;
  routeCode?: string | null;
  direction?: string | null;
  origin?: string | null;
  destination?: string | null;
  scheduledDepartureAt?: string | null;
  currentStopSequence?: number | null;
  currentStopIsTimepoint?: boolean;
  currentStopScheduledArrivalAt?: string | null;
  currentStopScheduledDepartureAt?: string | null;
  nextStop?: string | null;
  nextStopScheduledAt?: string | null;
  nextTimepoint?: string | null;
  nextTimepointScheduledAt?: string | null;
  scheduledAt?: string | null;
  etaAt?: string | null;
  deviationSeconds?: number | null;
  timingState?: ShiftTimetableTimingState | null;
  currentStop?: string | null;
  liveStopCode?: string | null;
  confirmedStopCode?: string | null;
  progressSource?: string | null;
  progressObservedAt?: string | null;
  departureSource?: string | null;
  departureObservedAt?: string | null;
  recoveryActive?: boolean;
  recoveryUntil?: string | null;
  recoveryEndsAt?: string | null;
  holdUntil?: string | null;
  holdSeconds?: number | null;
  holdAtStop?: string | null;
  holdStopSequence?: number | null;
  holdReason?: "scheduled_departure" | "timepoint" | "terminal_recovery" | string | null;
  followingTrip?: {
    tripId?: string | number | null;
    routeCode?: string | null;
    scheduledDepartureAt?: string | null;
    direction?: string | null;
    destination?: string | null;
  } | null;
};

export type ShiftTimetableStopTime = {
  id?: string | number;
  stopSequence: number;
  sequence?: number;
  stopName: string;
  stopCode?: string | null;
  scheduledArrivalAt?: string | null;
  scheduledDepartureAt?: string | null;
  actualArrivalAt?: string | null;
  actualDepartureAt?: string | null;
  arrivalSource?: string | null;
  arrivalObservedAt?: string | null;
  departureSource?: string | null;
  departureObservedAt?: string | null;
  dwellSeconds?: number | null;
  deviationSeconds?: number | null;
  timingState?: ShiftTimetableTimingState | null;
  isTimepoint?: boolean;
  source?: string | null;
  confidence?: string | null;
};

export type ShiftTimetableTrip = {
  id: string | number;
  publicId?: string | null;
  blockId?: string | null;
  blockDatabaseId?: string | number | null;
  blockPublicId?: string | null;
  routeCode: string;
  routeFamily: string;
  direction?: string | null;
  origin?: string | null;
  destination?: string | null;
  status: ShiftTimetableTripStatus | string;
  scheduledDepartureAt: string;
  scheduledArrivalAt?: string | null;
  actualDepartureAt?: string | null;
  actualArrivalAt?: string | null;
  operatorRobloxUserId?: number | null;
  operatorUsername?: string | null;
  operatorDisplayName?: string | null;
  vehicle?: string | null;
  bus?: string | null;
  currentStopSequence?: number | null;
  currentStop?: string | null;
  currentStopIsTimepoint?: boolean;
  currentStopScheduledArrivalAt?: string | null;
  currentStopScheduledDepartureAt?: string | null;
  liveStopCode?: string | null;
  confirmedStopCode?: string | null;
  progressSource?: string | null;
  progressObservedAt?: string | null;
  departureSource?: string | null;
  departureObservedAt?: string | null;
  nextStop?: string | null;
  nextStopScheduledAt?: string | null;
  nextTimepoint?: string | null;
  nextTimepointScheduledAt?: string | null;
  etaAt?: string | null;
  deviationSeconds?: number | null;
  timingState?: ShiftTimetableTimingState | null;
  headwaySeconds?: number | null;
  plannedHeadwaySeconds?: number | null;
  headwayState?: ShiftTimetableHeadwayState | null;
  recoveryUntil?: string | null;
  recoveryEndsAt?: string | null;
  recoveryActive?: boolean;
  holdUntil?: string | null;
  holdAtStop?: string | null;
  holdStopSequence?: number | null;
  holdReason?: "scheduled_departure" | "timepoint" | "terminal_recovery" | string | null;
  holdSeconds?: number | null;
  isExtra?: boolean;
  countsForReliability?: boolean;
  version: number;
  stops?: ShiftTimetableStopTime[];
};

export type ShiftTimetableBlock = {
  id: string | number;
  publicId?: string | null;
  routeFamily?: string | null;
  status: ShiftTimetableBlockStatus | string;
  operatorRobloxUserId?: number | null;
  operatorUsername?: string | null;
  operatorDisplayName?: string | null;
  vehicle?: string | null;
  currentTripId?: string | number | null;
  nextTripId?: string | number | null;
  followingTripId?: string | number | null;
  attentionReason?: string | null;
  recoveryUntil?: string | null;
  version: number;
  tripIds?: Array<string | number>;
};

export type ShiftTimetableAssignmentHistory = {
  id: number;
  shiftId: string;
  planId: number;
  tripId: number | null;
  tripPublicId: string | null;
  blockId: number | null;
  blockPublicId: string | null;
  robloxUserId: number;
  operatorUsername: string | null;
  routeCode: string | null;
  serverKey: string | null;
  moderationBatchId: string | null;
  idempotencyKey: string | null;
  status: "reserved" | "queued" | "picked_up" | "applied" | "failed" | "expired" | "cancelled";
  failureCode: string | null;
  failureMessage: string | null;
  expectedVehicle: string | null;
  expectedDepartureAt: string | null;
  createdByUserId: number | null;
  createdAt: string;
  updatedAt: string;
  releasedAt: string | null;
  releaseReason: string | null;
};

export type ShiftTimetableService = {
  id?: string | null;
  status: ShiftTimetablePlanStatus | "not_started" | string;
  version: number;
  startedAt?: string | null;
  firstDepartureAt?: string | null;
  horizonEndsAt?: string | null;
  leadTimeSeconds: number;
};

export type ShiftTimetableRouteFamily = {
  routeFamily: string;
  outboundRouteCode: string;
  inboundRouteCode: string;
  headwaySeconds: number;
  outboundHeadwaySeconds?: number | null;
  inboundHeadwaySeconds?: number | null;
  recoverySeconds?: number | null;
  status: "active" | "paused" | string;
  enabled?: boolean;
  requiredBuses?: number;
  version?: number;
};

export type ShiftDispatchTimetable = {
  shiftId: string;
  serverKey: string | null;
  generatedAt: string;
  freshness: "fresh" | "stale" | string;
  service: ShiftTimetableService;
  summary: {
    requiredBuses: number;
    activeBuses: number;
    onTimePercent: number | null;
    averageDeviationSeconds: number | null;
    worstDelaySeconds: number | null;
    missedTrips: number;
    bunchedTrips: number;
    gappedTrips: number;
  };
  routeFamilies: ShiftTimetableRouteFamily[];
  blocks: ShiftTimetableBlock[];
  trips: ShiftTimetableTrip[];
  recentAssignments?: ShiftTimetableAssignmentHistory[];
  groups: {
    needsOperator: Array<string | number>;
    active: Array<string | number>;
    upcoming: Array<string | number>;
    completed: Array<string | number>;
    missedCancelled: Array<string | number>;
    attention: Array<string | number>;
  };
};

export type ShiftTimetablePatternStop = {
  sequence?: number;
  stopSequence: number;
  stopName: string;
  stopCode?: string | null;
  arrivalOffsetSeconds: number;
  departureOffsetSeconds: number;
  dwellSeconds: number;
  isTimepoint: boolean;
  snapDistanceStuds?: number | null;
  snapDistanceWorld?: number | null;
  sourceOffsetSeconds?: number | null;
  runningAllowanceSeconds?: number | null;
  requiresReview?: boolean;
  endpointAdjustmentSeconds?: number | null;
  confidence?: string | null;
};

export type ShiftTimetablePattern = {
  id?: string | number;
  routeCode: string;
  routeFamily: string;
  direction?: string | null;
  origin?: string | null;
  destination?: string | null;
  revision: number;
  status?: "draft" | "published" | "retired" | string;
  sourceRuntimeSeconds?: number | null;
  publishedRuntimeSeconds?: number | null;
  runningTimeAllowancePercent?: number | null;
  runningAllowancePercent?: number | null;
  defaultDwellSeconds?: number | null;
  recoverySeconds?: number | null;
  needsEndpointReview?: boolean;
  warnings?: Array<string | Record<string, unknown>>;
  sourceHash?: string | null;
  sourceCapturedAt?: string | null;
  createdAt?: string | null;
  publishedAt?: string | null;
  stops: ShiftTimetablePatternStop[];
  audit?: {
    sourcePointCount?: number | null;
    resolvedStopCount?: number | null;
    maximumSampleGapSeconds?: number | null;
    maximumSnapDistanceStuds?: number | null;
    endpointAdjustmentSeconds?: number | null;
    warnings?: Array<string | Record<string, unknown>>;
  } | null;
};

export type ShiftTimetableCalibrationSuggestion = {
  routeCode: string;
  eligible: boolean;
  cleanTripCount: number;
  minimumTrips: number;
  stops: Array<{
    stopSequence: number;
    stopCode?: string | null;
    suggestedArrivalOffsetSeconds: number;
    sampleCount: number;
  }>;
};

export type ShiftTimetableRetimePreview = {
  tripId: string | number;
  deltaSeconds: number;
  cascade: boolean;
  affectedTrips: Array<{
    tripId: string | number;
    scheduledDepartureAt: string;
    scheduledArrivalAt: string;
  }>;
  conflicts: Array<
    | { type: "headway"; tripId: string | number; conflictingTripId: string | number; headwaySeconds: number; plannedHeadwaySeconds: number }
    | { type: "block_recovery"; tripId: string | number; previousTripId: string | number; shortfallSeconds: number }
  >;
  requiresConfirmation: boolean;
};

export type ShiftTimetablePlanDraft = {
  id?: string | number | null;
  shiftId: string;
  status: ShiftTimetablePlanStatus | string;
  version: number;
  leadTimeSeconds: number;
  totalRequiredBuses?: number | null;
  requiredBuses?: number | null;
  routes: ShiftTimetableRouteFamily[];
  patterns?: ShiftTimetablePattern[];
  updatedAt?: string | null;
};

export type ShiftTimetableDefinition = {
  shift: CurrentShift;
  plan: Omit<ShiftTimetablePlanDraft, "routes"> & {
    horizonSeconds?: number;
    serviceStartedAt?: string | null;
    firstDepartureAt?: string | null;
    generatedThrough?: string | null;
    closedAt?: string | null;
    createdAt?: string | null;
    publishedAt?: string | null;
  };
  routes: Array<ShiftTimetableRouteFamily & {
    id?: string | number;
    outboundPatternId?: string | number;
    inboundPatternId?: string | number;
    effectiveAt?: string | null;
    outboundPattern?: ShiftTimetablePattern | null;
    inboundPattern?: ShiftTimetablePattern | null;
  }>;
};

export type ShiftOperatorTimetable = {
  shiftId: string;
  serverKey: string | null;
  serverTime: string;
  serviceState: ShiftTimetablePlanStatus | string;
  version: number;
  operator: (ShiftPlayerTimetableSummary & { robloxUserId?: number }) | null;
  history: ShiftTimetableTrip[];
};

export type ShiftOperatorAvailability = "no_shift" | "scheduled" | "starting" | "online" | "stale";

export type ShiftOperatorState =
  | "not_present"
  | "wrong_team"
  | "waiting_for_bus"
  | "waiting_for_seat"
  | "waiting_for_service"
  | "waiting_for_dispatch"
  | "assignment_pending"
  | "assignment_failed"
  | "scheduled_trip"
  | "active_trip"
  | "recovery"
  | "free_drive";

export type ShiftOperatorDisplayTimezone = {
  id: string;
  label: string;
  abbreviation: string;
};

export type ShiftOperatorStateEnvelope = {
  availability: ShiftOperatorAvailability;
  operatorState: ShiftOperatorState;
  serverTime: string;
  displayTimezone: ShiftOperatorDisplayTimezone;
  shift: CurrentShift | null;
  server: (ShiftDispatchServer & {
    serverKey: string | null;
    placeId?: string | number | null;
    jobId?: string | null;
    heartbeatAt: string | null;
    heartbeatAgeSeconds: number | null;
    lastPlayerCount?: number | null;
  }) | null;
  presence: (ShiftPlayerPresence & { isLive?: boolean; seated?: boolean | null }) | null;
  bus: (ShiftBusPresence & { imageUrl?: string | null }) | null;
  routeAssignment: {
    status?: ShiftRouteAssignmentStatus | "none" | null;
    latestCommand?: ShiftRouteAssignment | null;
    timetableAssignment?: Record<string, unknown> | null;
    failureCode?: string | null;
    failureMessage?: string | null;
  } | null;
  timetable: {
    serviceState: ShiftTimetablePlanStatus | "not_started" | string;
    version: number;
    currentTrip: ShiftTimetableTrip | null;
    followingTrip: ShiftTimetableTrip | ShiftPlayerTimetableSummary["followingTrip"] | null;
    history: ShiftTimetableTrip[];
  } | null;
  conversation: {
    unreadCount: number;
    hasUnreadAlert: boolean;
    lastMessage: ShiftConversationMessage | null;
  };
  hubDeepLink: string | null;
};

export type ShiftOperatorRouteRunPoint = {
  id: number;
  mapX?: number | null;
  mapY?: number | null;
  x?: number | null;
  z?: number | null;
  ts?: number | null;
  speedMph?: number | null;
};

export type ShiftOperatorRouteRun = {
  id: string | number;
  routeCode: string | null;
  vehicle: string | null;
  startedAt: string | null;
  currentStop?: string | null;
  nextStop?: string | null;
  points: ShiftOperatorRouteRunPoint[];
};

export type ShiftOperatorRouteRunResponse = {
  serverId?: string | null;
  run: ShiftOperatorRouteRun | null;
  points?: ShiftOperatorRouteRunPoint[];
  reset: boolean;
  nextAfterPointId: number;
  hasMore: boolean;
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
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    body?: unknown;
    idempotencyKey?: string;
    signal?: AbortSignal;
  } = {},
) {
  let response: Response;

  try {
    response = await fetch(`${shiftsConfig.shiftsApiUrl}${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: "include",
      signal: options.signal,
    });
  } catch (error) {
    if (error && typeof error === "object" && "name" in error && error.name === "AbortError") {
      throw error;
    }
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
  timetable?: {
    scheduledTripId?: string | null;
    blockId?: string | null;
    expectedDepartureAt?: string | null;
  },
) {
  return fetchShiftJson<{ assignment: ShiftRouteAssignment }>(
    `/shifts/${encodeURIComponent(id)}/dispatch/players/${encodeURIComponent(robloxUserId)}/route-assignment`,
    {
      method: "POST",
      body: {
        routeCode,
        scheduledTripId: timetable?.scheduledTripId ?? null,
        blockId: timetable?.blockId ?? null,
        expectedDepartureAt: timetable?.expectedDepartureAt ?? null,
      },
    },
  );
}

function createIdempotencyKey(prefix: string) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function assertSupportedTimetableRoute(routeCode: string) {
  const normalized = String(routeCode).trim();
  if (!(LOWER_MYSTIC_TIMETABLE_ROUTE_CODES as readonly string[]).includes(normalized)) {
    throw new Error(`Route ${normalized || "N/A"} is not supported by the Lower Mystic timetable.`);
  }
  return normalized as LowerMysticTimetableRouteCode;
}

export async function getShiftDispatchTimetable(id: string) {
  return fetchShiftJson<ShiftDispatchTimetable>(
    `/shifts/${encodeURIComponent(id)}/dispatch/timetable`,
  );
}

export async function getShiftDispatchTimetableTrip(
  id: string,
  tripId: string | number,
  options: { signal?: AbortSignal } = {},
) {
  return fetchShiftJson<{
    trip: ShiftTimetableTrip;
    service: ShiftDispatchTimetable["service"];
  }>(
    `/shifts/${encodeURIComponent(id)}/dispatch/timetable/trips/${encodeURIComponent(tripId)}`,
    options,
  );
}

export async function getShiftDispatchTimetableBlock(
  id: string,
  blockId: string | number,
  options: { signal?: AbortSignal } = {},
) {
  return fetchShiftJson<{
    block: ShiftTimetableBlock;
    trips: ShiftTimetableTrip[];
    assignments: ShiftTimetableAssignmentHistory[];
    service: ShiftTimetableService;
  }>(
    `/shifts/${encodeURIComponent(id)}/dispatch/timetable/blocks/${encodeURIComponent(blockId)}`,
    options,
  );
}

export async function getShiftTimetable(id: string) {
  const response = await fetchShiftJson<{ timetable: ShiftTimetableDefinition }>(
    `/shifts/${encodeURIComponent(id)}/timetable`,
  );
  return response.timetable;
}

export async function updateShiftTimetableDraft(
  id: string,
  body: {
    version: number;
    leadTimeSeconds: number;
    routes: Array<{
      routeFamily: string;
      enabled: boolean;
      headwaySeconds: number;
      outboundHeadwaySeconds?: number | null;
      inboundHeadwaySeconds?: number | null;
      recoverySeconds?: number | null;
    }>;
  },
) {
  const response = await fetchShiftJson<{ timetable: ShiftTimetableDefinition }>(`/shifts/${encodeURIComponent(id)}/timetable/draft`, {
    method: "PUT",
    body,
    idempotencyKey: createIdempotencyKey("timetable-draft"),
  });
  return response.timetable;
}

export async function publishShiftTimetable(id: string, version: number) {
  const response = await fetchShiftJson<{ timetable: ShiftTimetableDefinition }>(`/shifts/${encodeURIComponent(id)}/timetable/publish`, {
    method: "POST",
    body: { version },
    idempotencyKey: createIdempotencyKey("timetable-publish"),
  });
  return response.timetable;
}

export async function startShiftTimetableService(id: string, version: number) {
  const response = await fetchShiftJson<{ timetable: ShiftDispatchTimetable }>(
    `/shifts/${encodeURIComponent(id)}/timetable/start-service`,
    {
      method: "POST",
      body: { version },
      idempotencyKey: createIdempotencyKey("timetable-start"),
    },
  );
  return response.timetable;
}

export async function getShiftTimetablePatterns() {
  const response = await fetchShiftJson<{ patterns?: ShiftTimetablePattern[] } | ShiftTimetablePattern[]>(
    "/shifts/timetable/patterns",
  );
  const patterns = Array.isArray(response) ? response : response.patterns || [];
  return patterns.filter((pattern) =>
    (LOWER_MYSTIC_TIMETABLE_ROUTE_CODES as readonly string[]).includes(String(pattern.routeCode)),
  );
}

export async function getShiftTimetableCalibration(routeCode: string) {
  const supportedRoute = assertSupportedTimetableRoute(routeCode);
  const response = await fetchShiftJson<{ suggestion: ShiftTimetableCalibrationSuggestion }>(
    `/shifts/timetable/patterns/${encodeURIComponent(supportedRoute)}/calibration`,
  );
  return response.suggestion;
}

export async function createShiftTimetablePatternRevision(
  routeCode: string,
  body: {
    baseRevision?: number;
    runningTimeAllowancePercent?: number;
    recoverySeconds: number;
    publish?: boolean;
    note?: string | null;
    warnings?: string[];
    stops: Array<{
      stopSequence: number;
      arrivalOffsetSeconds?: number;
      departureOffsetSeconds?: number;
      dwellSeconds?: number;
      isTimepoint?: boolean;
      endpointAdjustmentSeconds?: number | null;
      requiresReview?: boolean;
    }>;
  },
) {
  const supportedRoute = assertSupportedTimetableRoute(routeCode);
  return fetchShiftJson<{ pattern: ShiftTimetablePattern }>(
    `/shifts/timetable/patterns/${encodeURIComponent(supportedRoute)}/revisions`,
    {
      method: "POST",
      body,
      idempotencyKey: createIdempotencyKey(`pattern-${supportedRoute}`),
    },
  );
}

type TimetableMutationResponse = { timetable: ShiftDispatchTimetable } | ShiftDispatchTimetable;

function normalizeTimetableMutationResponse(response: TimetableMutationResponse) {
  return "timetable" in response ? response.timetable : response;
}

async function mutateShiftTimetable(
  path: string,
  body: Record<string, unknown>,
  keyPrefix: string,
) {
  const response = await fetchShiftJson<TimetableMutationResponse>(path, {
    method: "POST",
    body,
    idempotencyKey: createIdempotencyKey(keyPrefix),
  });
  return normalizeTimetableMutationResponse(response);
}

export async function assignShiftTimetableTrip(
  shiftId: string,
  tripId: string | number,
  body: { robloxUserId: number; version: number; note?: string | null },
) {
  return mutateShiftTimetable(
    `/shifts/${encodeURIComponent(shiftId)}/dispatch/timetable/trips/${encodeURIComponent(tripId)}/assign`,
    body,
    "trip-assign",
  );
}

export async function retimeShiftTimetableTrip(
  shiftId: string,
  tripId: string | number,
  body: {
    version: number;
    scheduledDepartureAt?: string;
    delaySeconds?: number;
    cascade: true;
    confirmConflicts?: boolean;
    note?: string | null;
  },
) {
  return mutateShiftTimetable(
    `/shifts/${encodeURIComponent(shiftId)}/dispatch/timetable/trips/${encodeURIComponent(tripId)}/retime`,
    body,
    "trip-retime",
  );
}

export async function previewShiftTimetableTripRetime(
  shiftId: string,
  tripId: string | number,
  body: { version: number; scheduledDepartureAt?: string; delaySeconds?: number; cascade: true },
) {
  const response = await fetchShiftJson<{ preview: ShiftTimetableRetimePreview }>(
    `/shifts/${encodeURIComponent(shiftId)}/dispatch/timetable/trips/${encodeURIComponent(tripId)}/retime-preview`,
    { method: "POST", body },
  );
  return response.preview;
}

export async function cancelShiftTimetableTrip(
  shiftId: string,
  tripId: string | number,
  body: { version: number; note?: string | null },
) {
  return mutateShiftTimetable(
    `/shifts/${encodeURIComponent(shiftId)}/dispatch/timetable/trips/${encodeURIComponent(tripId)}/cancel`,
    body,
    "trip-cancel",
  );
}

export async function createExtraShiftTimetableTrip(
  shiftId: string,
  body: {
    version: number;
    routeCode: string;
    scheduledDepartureAt: string;
    robloxUserId?: number | null;
    note?: string | null;
  },
) {
  return mutateShiftTimetable(
    `/shifts/${encodeURIComponent(shiftId)}/dispatch/timetable/trips/extra`,
    { ...body, routeCode: assertSupportedTimetableRoute(body.routeCode) },
    "trip-extra",
  );
}

export async function reassignShiftTimetableBlock(
  shiftId: string,
  blockId: string | number,
  body: {
    robloxUserId: number;
    effectiveTripId?: string | null;
    version: number;
    note?: string | null;
  },
) {
  return mutateShiftTimetable(
    `/shifts/${encodeURIComponent(shiftId)}/dispatch/timetable/blocks/${encodeURIComponent(blockId)}/reassign`,
    body,
    "block-reassign",
  );
}

export async function setShiftTimetableBlockPaused(
  shiftId: string,
  blockId: string | number,
  paused: boolean,
  body: { version: number; note?: string | null },
) {
  return mutateShiftTimetable(
    `/shifts/${encodeURIComponent(shiftId)}/dispatch/timetable/blocks/${encodeURIComponent(blockId)}/${paused ? "pause" : "resume"}`,
    body,
    paused ? "block-pause" : "block-resume",
  );
}

export async function changeShiftTimetableHeadway(
  shiftId: string,
  routeFamily: string,
  body: { headwaySeconds: number; effectiveAt: string; version: number; note?: string | null },
) {
  return mutateShiftTimetable(
    `/shifts/${encodeURIComponent(shiftId)}/dispatch/timetable/routes/${encodeURIComponent(routeFamily)}/headway`,
    body,
    "route-headway",
  );
}

export async function setShiftTimetableRoutePaused(
  shiftId: string,
  routeFamily: string,
  paused: boolean,
  body: { version: number; note?: string | null },
) {
  return mutateShiftTimetable(
    `/shifts/${encodeURIComponent(shiftId)}/dispatch/timetable/routes/${encodeURIComponent(routeFamily)}/${paused ? "pause" : "resume"}`,
    body,
    paused ? "route-pause" : "route-resume",
  );
}

export async function getCurrentOperatorTimetable() {
  return fetchShiftJson<ShiftOperatorTimetable>(
    "/shifts/current/operator/timetable",
  );
}

export async function getCurrentOperatorState(signal?: AbortSignal) {
  return fetchShiftJson<ShiftOperatorStateEnvelope>("/shifts/current/operator", { signal });
}

export async function getCurrentOperatorConversation(
  options: {
    afterId?: number;
    beforeId?: number;
    limit?: number;
    seedLatest?: boolean;
    signal?: AbortSignal;
  } = {},
) {
  const params = new URLSearchParams({
    limit: String(Math.min(100, Math.max(1, options.limit ?? 50))),
  });
  if (options.afterId !== undefined) params.set("afterId", String(Math.max(0, options.afterId)));
  if (options.beforeId !== undefined) params.set("beforeId", String(Math.max(1, options.beforeId)));
  if (options.seedLatest) params.set("seedLatest", "1");
  return fetchShiftJson<ShiftConversationThread & { nextAfterId?: number; unreadCount?: number; hasUnreadAlert?: boolean }>(
    `/shifts/current/operator/conversation?${params.toString()}`,
    { signal: options.signal },
  );
}

export async function sendCurrentOperatorConversationMessage(body: {
  clientMessageId: string;
  kind: "message" | "alert";
  text: string;
  replyToMessageId?: number | null;
}) {
  return fetchShiftJson<{ message: ShiftConversationMessage; idempotent: boolean }>(
    "/shifts/current/operator/conversation/messages",
    { method: "POST", body },
  );
}

export async function markCurrentOperatorConversationRead(throughMessageId?: number | null) {
  return fetchShiftJson<{ read: { conversationId: number; lastReadMessageId: number } | null }>(
    "/shifts/current/operator/conversation/read",
    { method: "POST", body: { throughMessageId: throughMessageId ?? null } },
  );
}

export async function getCurrentOperatorRouteRun(
  afterPointId?: number,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams();
  if (afterPointId !== undefined) params.set("afterPointId", String(Math.max(0, afterPointId)));
  const suffix = params.size ? `?${params.toString()}` : "";
  const response = await fetchShiftJson<ShiftOperatorRouteRunResponse>(
    `/shifts/current/operator/route-run${suffix}`,
    { signal },
  );
  return {
    ...response,
    run: response.run
      ? { ...response.run, points: response.points ?? response.run.points ?? [] }
      : null,
  };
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
