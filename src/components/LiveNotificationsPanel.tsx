import React, { useMemo } from "react";
import { Bell, BellOff } from "lucide-react";
import type { ShiftDispatchEvent } from "../shifts";
import "./LiveNotificationsPanel.css";

export type DispatchNotificationCategory = ShiftDispatchEvent["category"];

type LiveNotificationsPanelProps = {
  serverId: string | null;
  serverLabel?: string | null;
  events: ShiftDispatchEvent[];
  error?: string | null;
  visible: boolean;
  collapsed: boolean;
  categories: Record<DispatchNotificationCategory, boolean>;
  onToggleCollapsed: () => void;
  onSelectPlayer: (robloxUserId: number, serverId: string | null) => void;
  onSelectStop: (stopName: string, serverId: string | null) => void;
};

const CATEGORY_COLORS: Record<DispatchNotificationCategory, string> = {
  joins: "#22c55e",
  leaves: "#f87171",
  cash: "#facc15",
  bus: "#60a5fa",
  route: "#a78bfa",
  stop: "#fb923c",
  team: "#38bdf8",
  other: "#94a3b8",
};

const formatEventTime = (value: number) => {
  const date = new Date(value * 1000);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
};

const getSnapshot = (event: ShiftDispatchEvent, key: "previous" | "current") => {
  const value = event.payload?.[key];
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
};

const textValue = (value: unknown, fallback: string) => {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed || fallback;
};

const describeEvent = (event: ShiftDispatchEvent) => {
  const previous = getSnapshot(event, "previous");
  const current = getSnapshot(event, "current");
  const player = event.displayName || event.username || textValue(current?.displayName ?? previous?.displayName, "Player");
  switch (event.type) {
    case "player_joined":
      return { title: `${player} joined`, detail: "Entered the Lower Mystic shift server.", stopName: null };
    case "player_left":
      return { title: `${player} left`, detail: "Left the Lower Mystic shift server.", stopName: null };
    case "route_changed":
      return { title: `${player} changed route`, detail: `${textValue(previous?.routeCode, "None")} → ${textValue(current?.routeCode, "None")}`, stopName: null };
    case "stop_changed": {
      const stopName = textValue(current?.currentStop ?? current?.currentStopCode, "N/A");
      return { title: `${player} advanced`, detail: `${textValue(previous?.currentStop ?? previous?.currentStopCode, "No stop")} → ${stopName}`, stopName: stopName === "N/A" ? null : stopName };
    }
    case "bus_changed":
      return { title: `${player} changed bus`, detail: `${textValue(previous?.bus ?? previous?.vehicle, "None")} → ${textValue(current?.bus ?? current?.vehicle, "None")}`, stopName: null };
    case "team_changed":
      return { title: `${player} changed team`, detail: `${textValue(previous?.team ?? previous?.role, "None")} → ${textValue(current?.team ?? current?.role, "None")}`, stopName: null };
    case "cash_changed":
      return { title: `${player} cash updated`, detail: typeof current?.cash === "number" ? `$${current.cash.toLocaleString()}` : "N/A", stopName: null };
    default:
      return { title: event.message || `${player} updated`, detail: null, stopName: null };
  }
};

const LiveNotificationsPanel: React.FC<LiveNotificationsPanelProps> = ({
  serverId,
  serverLabel = "Lower Mystic Shift Server",
  events,
  error,
  visible,
  collapsed,
  categories,
  onToggleCollapsed,
  onSelectPlayer,
  onSelectStop,
}) => {
  const filteredStack = useMemo(
    () => events.filter((event) => categories[event.category]).slice(-25),
    [categories, events]
  );

  if (!visible || !serverId) return null;

  return (
    <div className={`live-notifications-panel${collapsed ? " live-notifications-panel--collapsed" : ""}`}>
      <div className="live-notifications-panel__chrome">
        <div className="live-notifications-panel__server-indicator" title={serverId}>
          <span className="live-notifications-panel__server-label">Selected Server</span>
          <span className="live-notifications-panel__server-value">{serverLabel}</span>
        </div>
        <button type="button" className="live-notifications-panel__toggle" onClick={onToggleCollapsed}>
          {collapsed ? <Bell size={14} /> : <BellOff size={14} />}
          {collapsed ? `Show Events${filteredStack.length > 0 ? ` (${filteredStack.length})` : ""}` : "Hide Events"}
        </button>
      </div>

      <div className="live-notifications-panel__content" aria-hidden={collapsed}>
        {error ? <p className="live-notifications-panel__empty">Unable to load live events.</p> : null}
        {!error && filteredStack.length === 0 ? (
          <p className="live-notifications-panel__empty">Listening for new player events on this server.</p>
        ) : null}
        {!error && filteredStack.length > 0 ? (
          <div className="live-notifications-panel__list" aria-label="Live notifications">
            {filteredStack.slice().reverse().map((event) => {
              const description = describeEvent(event);
              const canSelectPlayer = Number.isFinite(event.robloxUserId) && event.robloxUserId > 0;
              return (
                <article
                  key={event.id}
                  className="live-notifications-panel__item"
                  style={{ "--live-event-color": CATEGORY_COLORS[event.category] } as React.CSSProperties}
                >
                  <div className="live-notifications-panel__item-top">
                    {canSelectPlayer ? (
                      <button
                        type="button"
                        className="live-notifications-panel__link"
                        onClick={() => onSelectPlayer(event.robloxUserId, event.serverId)}
                      >
                        {description.title}
                      </button>
                    ) : (
                      <span className="live-notifications-panel__item-title">{description.title}</span>
                    )}
                    <span className="live-notifications-panel__time">{formatEventTime(event.ts)}</span>
                  </div>
                  {description.detail ? (
                    description.stopName ? (
                      <button
                        type="button"
                        className="live-notifications-panel__detail live-notifications-panel__link live-notifications-panel__link--stop"
                        onClick={() => onSelectStop(description.stopName!, event.serverId)}
                      >
                        {description.detail}
                      </button>
                    ) : (
                      <p className="live-notifications-panel__detail">{description.detail}</p>
                    )
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default LiveNotificationsPanel;
