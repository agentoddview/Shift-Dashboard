import { BusFront, Check, ChevronDown, Clock3, Route, RotateCcw, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { MouseEvent } from "react";
import type { Player } from "../dashboard";
import { buildRouteProgressFromLiveData } from "../routeProgress/routeProgress";
import type {
  ShiftAvailableRoute,
  ShiftPlayerPresence,
  ShiftRouteAssignment,
} from "../shifts";
import { getBusImageSrc, prettifyBusName } from "../utils/busImages";
import { Avatar } from "./Avatar";
import RouteProgressRing from "./RouteProgressRing";
import "./RouteAssignmentWorkspace.css";

type RouteAssignmentWorkspaceProps = {
  players: Player[];
  presence: ShiftPlayerPresence[];
  scheduledRoutes: string[];
  avatarUrl: (userId: number) => string;
  disabled?: boolean;
  onAssign: (userId: number, routeCode: string) => Promise<ShiftRouteAssignment>;
  onOpenPlayer: (userId: number) => void;
  onPlayerContextMenu?: (event: MouseEvent<HTMLElement>, userId: number) => void;
};

type AssignmentGroup = "needs" | "waiting" | "active";

const PENDING_STATUSES = new Set(["pending", "picked_up"]);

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

export default function RouteAssignmentWorkspace({
  players,
  presence,
  scheduledRoutes,
  avatarUrl,
  disabled = false,
  onAssign,
  onOpenPlayer,
  onPlayerContextMenu,
}: RouteAssignmentWorkspaceProps) {
  const [selections, setSelections] = useState<Record<number, string>>({});
  const [openPickerId, setOpenPickerId] = useState<number | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [localAssignments, setLocalAssignments] = useState<Record<number, ShiftRouteAssignment>>({});
  const [localErrors, setLocalErrors] = useState<Record<number, string>>({});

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

  const applyAssignment = async (userId: number) => {
    const routeCode = selections[userId];
    if (!routeCode) return;
    setConfirmingId(null);
    setLocalErrors((current) => ({ ...current, [userId]: "" }));
    const optimistic: ShiftRouteAssignment = {
      batchId: `pending-${userId}`,
      status: "pending",
      robloxUserId: userId,
      routeCode,
    };
    setLocalAssignments((current) => ({ ...current, [userId]: optimistic }));
    try {
      const assignment = await onAssign(userId, routeCode);
      setLocalAssignments((current) => ({ ...current, [userId]: assignment }));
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
    { key: "needs", title: "Needs route assignment", description: "Seated operators waiting for dispatch.", rows: grouped.needs },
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
            <p>Assign only routes published by each operator’s current bus.</p>
          </div>
          <div className="route-assignment-intro__count">
            <strong>{rows.length}</strong>
            <span>Bus Operators</span>
          </div>
        </header>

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
                  const routes = Array.isArray(item.availableRoutes) ? item.availableRoutes : [];
                  const assignment = localAssignments[userId] || item.routeAssignment || null;
                  const assignmentStatus = statusPresentation(assignment);
                  const pending = Boolean(assignment && PENDING_STATUSES.has(assignment.status));
                  const selectedRoute = selections[userId] || "";
                  const currentRoute = normalizeRouteCode(item.freedriveEnabled ? "FD" : item.routeCode);
                  const active = section.key === "active";
                  const busImage = getBusImageSrc(item.bus);
                  const progress = buildRouteProgressFromLiveData({
                    orderedStops: player.orderedRouteStops,
                    routeCode: player.routeCode,
                    currentStop: player.currentStopCode,
                    nextStop: player.nextStop,
                  });
                  const needsConfirmation = active && selectedRoute !== currentRoute;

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
                        <RoutePicker
                          routes={routes}
                          scheduledRoutes={scheduledRoutes}
                          selected={selectedRoute}
                          open={openPickerId === userId}
                          disabled={disabled || pending || item.routeAssignmentReady !== true}
                          onOpenChange={(open) => setOpenPickerId(open ? userId : null)}
                          onSelect={(routeCode) => {
                            setSelections((current) => ({ ...current, [userId]: routeCode }));
                            setConfirmingId(null);
                          }}
                        />
                        {confirmingId === userId ? (
                          <div className="route-assignment-confirm">
                            <span>Replace {currentRoute === "FD" ? "Free Drive" : `Route ${currentRoute}`}?</span>
                            <button type="button" onClick={() => void applyAssignment(userId)}>Confirm</button>
                            <button type="button" onClick={() => setConfirmingId(null)}>Cancel</button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="route-assignment-row__assign"
                            disabled={disabled || pending || !selectedRoute || item.routeAssignmentReady !== true}
                            onClick={() => {
                              if (needsConfirmation) setConfirmingId(userId);
                              else void applyAssignment(userId);
                            }}
                          >
                            {pending ? "Applying…" : active ? "Reassign" : "Assign"}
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
