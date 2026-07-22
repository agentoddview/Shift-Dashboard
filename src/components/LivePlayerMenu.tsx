import React, { useMemo } from "react";
import { Bus, CalendarClock, Clock3, Crosshair, MapPin, MessagesSquare, TriangleAlert, X } from "lucide-react";
import { shouldIncludeRunInRouteRunsList } from "../api/routeRuns";
import type { Player } from "../dashboard";
import { useRouteRuns } from "../hooks/useRouteRuns";
import { useTheme } from "../ThemeContext";
import { buildRouteProgressFromLiveData } from "../routeProgress/routeProgress";
import { getBusImageSrc, prettifyBusName } from "../utils/busImages";
import { nameColorForPlayer } from "../utils/nameColor";
import { routeProgressTimingLabel, formatLocalTime, formatDurationSeconds } from "../utils/timetable";
import { Avatar } from "./Avatar";
import RouteProgressRing from "./RouteProgressRing";
import "./LivePlayerMenu.css";

export type LivePlayerMenuProps = {
  player: Player | null;
  shiftId?: string | null;
  serverId?: string | null;
  avatarUrl?: string | null;
  selectedRouteRunId?: string | null;
  showBackToCurrentRun?: boolean;
  onCenterOnMap?: () => void;
  onSelectRouteRun?: (runId: string) => void;
  onBackToCurrentRun?: () => void;
  onViewRoute?: () => void;
  onClose?: () => void;
  onPlayerContextMenu?: (event: React.MouseEvent<HTMLElement>, userId: number) => void;
  conversationUnreadCount?: number;
  conversationHasUnreadAlert?: boolean;
  onOpenConversation?: () => void;
  onOpenTimetable?: (focus: { tripId?: string | number | null; blockId?: string | null }) => void;
};

const hasValue = (value: string | null | undefined) => typeof value === "string" && value.trim().length > 0;

const formatCash = (value: number | null | undefined) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return "N/A";
  return value.toLocaleString();
};

const formatCoord = (value: number | null | undefined, digits: number) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return "N/A";
  return value.toFixed(digits);
};

const formatMiles = (value: number | null | undefined) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return "N/A";
  return value.toFixed(2);
};

const formatMapPercent = (value: number | null | undefined) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return "N/A";
  return `${Math.round(value * 100)}%`;
};

const formatRunDuration = (value: number | null | undefined) => {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return "0m";
  const totalSeconds = Math.floor(value);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
};

const stripLeadingBusWord = (value: string | null | undefined): string | null => {
  if (typeof value !== "string" || value.trim().length === 0) return null;
  return value.trim().replace(/^bus\s+/i, "");
};

export const LivePlayerMenu: React.FC<LivePlayerMenuProps> = ({
  player,
  shiftId = null,
  serverId,
  avatarUrl = null,
  selectedRouteRunId = null,
  showBackToCurrentRun = false,
  onCenterOnMap,
  onSelectRouteRun,
  onBackToCurrentRun,
  onViewRoute,
  onClose,
  onPlayerContextMenu,
  conversationUnreadCount = 0,
  conversationHasUnreadAlert = false,
  onOpenConversation,
  onOpenTimetable,
}) => {
  const { theme } = useTheme();
  const {
    data: routeRuns = [],
    isLoading: routeRunsLoading,
    error: routeRunsError,
  } = useRouteRuns(shiftId, serverId ?? null, player?.userId ?? null, 24);
  const filteredRouteRuns = useMemo(
    () => routeRuns.filter((run) => shouldIncludeRunInRouteRunsList(run)),
    [routeRuns],
  );
  const currentSpeed =
    typeof player?.speed === "number"
      ? player.speed
      : typeof player?.speedMph === "number"
        ? player.speedMph
        : null;
  const milesValue =
    typeof player?.gameMiles === "number"
      ? player.gameMiles
      : typeof player?.miles === "number"
        ? player.miles
        : null;
  const routeCodeValue = hasValue(player?.routeCode) ? player?.routeCode?.trim() : "N/A";
  const nextStopValue = hasValue(player?.nextStop) ? player?.nextStop?.trim() : "N/A";
  const serviceStatus =
    typeof player?.freedriveEnabled === "boolean"
      ? player.freedriveEnabled
        ? "Freedrive"
        : "Service"
      : hasValue(player?.status)
        ? player?.status?.trim()
        : "N/A";
  const vehicleValue = player?.vehicle === null || player?.vehicle === undefined || player.vehicle === ""
    ? "N/A"
    : String(player.vehicle);
  const prettyBusName = stripLeadingBusWord(prettifyBusName(player?.bus));
  const busValue = prettyBusName ?? "N/A";
  const busImageSrc = getBusImageSrc(player?.bus ?? null);
  const busWatermarkLabel = busValue === "N/A" ? "Unknown Bus" : busValue;
  const roleValue = hasValue(player?.team) ? player?.team?.trim() : hasValue(player?.role) ? player?.role?.trim() : "N/A";
  const rankValue = hasValue(player?.rank) ? player?.rank?.trim() : "N/A";
  const routeProgressSnapshot = useMemo(
    () =>
      buildRouteProgressFromLiveData({
        routeCode: player?.routeCode ?? null,
        orderedStops: player?.orderedRouteStops ?? null,
        currentStop: player?.currentStopCode ?? null,
        nextStop: player?.nextStop ?? null,
      }),
    [player?.currentStopCode, player?.nextStop, player?.orderedRouteStops, player?.routeCode]
  );
  const mapXPercent = formatMapPercent(player?.position?.mapX);
  const mapYPercent = formatMapPercent(player?.position?.mapY);
  const worldXValue = formatCoord(player?.position?.worldX, 1);
  const worldZValue = formatCoord(player?.position?.worldZ, 1);
  const hasMapCoordinates =
    typeof player?.position?.mapX === "number" &&
    Number.isFinite(player.position.mapX) &&
    typeof player?.position?.mapY === "number" &&
    Number.isFinite(player.position.mapY);
  const timetable = player?.timetable ?? null;
  const scheduleTone = timetable?.timingState || "no_data";
  const scheduleStatusLabel = timetable
    ? routeProgressTimingLabel(timetable.timingState, timetable.deviationSeconds, timetable.status)
    : null;
  const recoveryEndsAt = timetable?.recoveryActive === true
    ? timetable.recoveryEndsAt || timetable.recoveryUntil
    : null;
  const recoverySeconds = recoveryEndsAt
    ? Math.max(0, Math.round((Date.parse(recoveryEndsAt) - Date.now()) / 1000))
    : null;

  const profileNameColor = useMemo(
    () =>
      nameColorForPlayer({
        groupRank: player?.rank ? Number(player.rank) : undefined,
        role: player?.role ?? null,
      }),
    [player?.rank, player?.role]
  );

  const rootClassName =
    theme === "light" ? "live-player-menu live-player-menu--light" : "live-player-menu live-player-menu--dark";

  return (
    <section
      className={rootClassName}
      aria-label="Live Player Menu"
      onContextMenu={
        player && onPlayerContextMenu
          ? (event) => onPlayerContextMenu(event, player.userId)
          : undefined
      }
    >
      <header className="live-player-menu__header">
        <div>
          <p className="live-player-menu__eyebrow">Selection</p>
          <h3 className="live-player-menu__title">Live Player Menu</h3>
        </div>
        {player ? (
          <div className="live-player-menu__header-actions">
            {onClose ? (
              <button
                type="button"
                className="live-player-menu__icon-btn"
                onClick={onClose}
                title="Deselect player"
                aria-label="Deselect player"
              >
                <X size={15} />
              </button>
            ) : null}
          </div>
        ) : null}
      </header>

      <div className="live-player-menu__scroll">
        <div className="live-player-menu__scroll-content">
          {!player ? (
            <div className="live-player-menu__empty">
              <p className="live-player-menu__empty-title">Select a player on the map to view details</p>
              <p className="live-player-menu__empty-copy">
                Click a map dot or any player row to open route, vehicle, location, and live stats.
              </p>
            </div>
          ) : (
            <>
            <div className="live-player-menu__scroll-surface">
              <section className="busHero busHero--sticky" aria-label="Bus photo preview">
                {busImageSrc ? (
                  <img className="busHeroImg" src={busImageSrc} alt={busValue === "N/A" ? "Bus image" : `${busValue} bus`} />
                ) : (
                  <div className="busHeroPlaceholder">No bus image</div>
                )}
                <div className="busHeroWatermark" title={busWatermarkLabel}>
                  <Bus size={13} className="busHeroWatermarkIcon" />
                  <span className="busHeroWatermarkText">{busWatermarkLabel}</span>
                </div>
              </section>
            </div>

            <section className="live-player-menu__hero">
              <div className="live-player-menu__hero-top">
                <div className="live-player-menu__hero-copy">
                  <div className="live-player-menu__profile">
                    <Avatar
                      src={avatarUrl}
                      alt={`${player.username} avatar`}
                      className="live-player-menu__avatar"
                    />
                    <div className="live-player-menu__name-wrap">
                      <span
                        className="live-player-menu__name-link"
                        style={profileNameColor ? { color: profileNameColor } : undefined}
                      >
                        {player.displayName || player.username}
                      </span>
                      <span className="live-player-menu__username-link">
                        @{player.username}
                      </span>
                    </div>
                  </div>
                  <div className="live-player-menu__badges">
                    <span className="live-player-menu__badge">Next: {nextStopValue}</span>
                  </div>
                  {conversationUnreadCount > 0 && onOpenConversation ? (
                    <button
                      type="button"
                      className={`live-player-menu__conversation-alert${conversationHasUnreadAlert ? " live-player-menu__conversation-alert--priority" : ""}`}
                      onClick={onOpenConversation}
                    >
                      {conversationHasUnreadAlert ? <TriangleAlert size={14} /> : <MessagesSquare size={14} />}
                      {conversationUnreadCount} new {conversationUnreadCount === 1 ? "message" : "messages"}
                    </button>
                  ) : null}
                </div>
                <div className="live-player-menu__progress">
                  <RouteProgressRing
                    snapshot={routeProgressSnapshot}
                    size={82}
                    strokeWidth={9}
                    label="Route completion"
                  />
                </div>
              </div>
            </section>

            {timetable ? (
              <section className={`live-player-menu__schedule live-player-menu__schedule--${scheduleTone}`} aria-label="Schedule adherence">
                <header className="live-player-menu__schedule-header">
                  <span><Clock3 size={14} /> Schedule</span>
                  <span className="live-player-menu__schedule-header-actions">
                    <strong>{scheduleStatusLabel}</strong>
                    {onOpenTimetable ? <button type="button" onClick={() => onOpenTimetable({ tripId: timetable.tripId, blockId: timetable.blockId })}><CalendarClock size={13} /> Full block</button> : null}
                  </span>
                </header>
                <div className="live-player-menu__schedule-primary">
                  <div>
                    <small>Block / run</small>
                    <strong>{timetable.blockPublicId || timetable.blockId || "N/A"} · {timetable.tripPublicId || timetable.tripId || "N/A"}</strong>
                  </div>
                  <div>
                    <small>Scheduled departure</small>
                    <strong>{formatLocalTime(timetable.scheduledDepartureAt)}</strong>
                  </div>
                </div>
                <div className="live-player-menu__schedule-next">
                  <div>
                    <small>Next stop</small>
                    <strong>{timetable.nextStop || nextStopValue}</strong>
                  </div>
                  <span>
                    Scheduled {formatLocalTime(timetable.nextStopScheduledAt)}
                  </span>
                </div>
                <div className="live-player-menu__schedule-next">
                  <div>
                    <small>Next timepoint</small>
                    <strong>{timetable.nextTimepoint || "N/A"}</strong>
                  </div>
                  <span>
                    Due {formatLocalTime(timetable.nextTimepointScheduledAt)}
                    {timetable.etaAt ? ` · ETA ${formatLocalTime(timetable.etaAt)}` : ""}
                  </span>
                </div>
                {typeof timetable.holdSeconds === "number" && timetable.holdSeconds > 0 && timetable.holdAtStop && timetable.currentStop && timetable.holdAtStop.trim().toLocaleLowerCase() === timetable.currentStop.trim().toLocaleLowerCase() ? (
                  <p className="live-player-menu__schedule-cue live-player-menu__schedule-cue--hold">
                    HOLD at {timetable.holdAtStop} · {formatDurationSeconds(timetable.holdSeconds)}
                  </p>
                ) : recoverySeconds !== null && recoverySeconds > 0 ? (
                  <p className="live-player-menu__schedule-cue">
                    Terminal recovery {formatDurationSeconds(recoverySeconds)} remaining
                  </p>
                ) : null}
              </section>
            ) : null}

            <section className="live-player-menu__tile-grid">
              <article className="live-player-menu__tile live-player-menu__tile--wide">
                <p className="live-player-menu__tile-label">Route</p>
                <p className="live-player-menu__tile-value">{routeCodeValue}</p>
                <p className="live-player-menu__tile-subtle">Status: {serviceStatus}</p>
              </article>
              <article className="live-player-menu__tile live-player-menu__tile--wide">
                <p className="live-player-menu__tile-label">Vehicle / Bus</p>
                <p className="live-player-menu__tile-value">{busValue}</p>
                <p className="live-player-menu__tile-subtle">Vehicle {vehicleValue}</p>
              </article>
            </section>

            <section className="live-player-menu__stats-grid">
              <article className="live-player-menu__tile">
                <p className="live-player-menu__tile-label">Speed</p>
                <p className="live-player-menu__tile-value">
                  {currentSpeed === null ? "N/A" : `${Math.round(currentSpeed)} mph`}
                </p>
              </article>
              <article className="live-player-menu__tile">
                <p className="live-player-menu__tile-label">Miles</p>
                <p className="live-player-menu__tile-value">{formatMiles(milesValue)}</p>
              </article>
              <article className="live-player-menu__tile">
                <p className="live-player-menu__tile-label">Cash</p>
                <p className="live-player-menu__tile-value">{formatCash(player.cash)}</p>
              </article>
              <article className="live-player-menu__tile">
                <p className="live-player-menu__tile-label">Role / Rank</p>
                <p className="live-player-menu__tile-value">{roleValue}</p>
                <p className="live-player-menu__tile-subtle">Rank {rankValue}</p>
              </article>
            </section>

            <section className="live-player-menu__position-card">
              <div className="live-player-menu__position-left">
                <p className="live-player-menu__position-label">
                  <MapPin size={14} />
                  Bus Position
                </p>
                <div className="live-player-menu__position-values">
                  <p className="live-player-menu__position-row">Map: {mapXPercent} / {mapYPercent}</p>
                  <p className="live-player-menu__position-row">World: {worldXValue}, {worldZValue}</p>
                </div>
              </div>
              {onCenterOnMap ? (
                <button
                  type="button"
                  className="live-player-menu__ghost-btn live-player-menu__ghost-btn--position"
                  onClick={onCenterOnMap}
                  disabled={!hasMapCoordinates}
                  title={!hasMapCoordinates ? "No map coordinates available" : "Center on map"}
                >
                  <Crosshair size={14} />
                  Center on Map
                </button>
              ) : null}
            </section>

            <section className="live-player-menu__runs-card">
              <div className="live-player-menu__runs-header">
                <p className="live-player-menu__runs-title">Route Runs (Last 24h)</p>
                {showBackToCurrentRun && onBackToCurrentRun ? (
                  <button
                    type="button"
                    className="live-player-menu__runs-back"
                    onClick={onBackToCurrentRun}
                  >
                    Back to Current Run
                  </button>
                ) : null}
              </div>
              {routeRunsLoading ? (
                <p className="live-player-menu__runs-muted">Loading route runs...</p>
              ) : null}
              {routeRunsError ? (
                <p className="live-player-menu__runs-muted">Unable to load route runs.</p>
              ) : null}
              {!routeRunsLoading && !routeRunsError && filteredRouteRuns.length === 0 ? (
                <p className="live-player-menu__runs-muted">No runs in the last 24 hours.</p>
              ) : null}
              {!routeRunsLoading && !routeRunsError && filteredRouteRuns.length > 0 ? (
                <div className="live-player-menu__runs-list">
                  {filteredRouteRuns.map((run) => (
                    <button
                      key={run.id}
                      type="button"
                      className={
                        run.id === selectedRouteRunId
                          ? "live-player-menu__runs-row live-player-menu__runs-row--active"
                          : "live-player-menu__runs-row"
                      }
                      onClick={() => onSelectRouteRun?.(run.id)}
                    >
                      <span className="live-player-menu__runs-route">
                        {run.route_code || "Unknown route"}
                      </span>
                      <span className="live-player-menu__runs-meta">
                        {formatRunDuration(run.duration_s)}
                      </span>
                      <span className="live-player-menu__runs-meta">
                        {run.vehicle || "Unknown vehicle"}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </section>

            </>
          )}

          {onViewRoute ? (
            <footer className="live-player-menu__footer">
              <button
                type="button"
                className="live-player-menu__view-btn live-player-menu__view-btn--route"
                onClick={onViewRoute}
                disabled={!player || routeCodeValue === "N/A"}
              >
                View Route
              </button>
            </footer>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export default LivePlayerMenu;
