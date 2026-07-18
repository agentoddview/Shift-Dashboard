import { useMemo, type CSSProperties } from "react";
import { BusFront } from "lucide-react";
import { buildRouteProgressFromLiveData } from "../routeProgress/routeProgress";
import { getBusImageSrc, prettifyBusName } from "../utils/busImages";
import type { ShiftPlayerTimetableSummary } from "../shifts";
import { formatDeviation, timingStateLabel } from "../utils/timetable";
import {
  BUS_PREVIEW_DIMENSIONS,
  MARKER_FIELD_ORDER,
  MARKER_TEXT_SIZE_PX,
  type DispatchMapPreferences,
  type MarkerFieldKey,
} from "../map/mapDisplayPreferences";
import "./PlayerMarkerOverlay.css";

export type MarkerOverlayPlayer = {
  userId: number;
  name: string;
  displayName?: string;
  team?: string;
  miles?: number | null;
  speedMph?: number | null;
  speed?: number | null;
  vehicle?: string | number | null;
  bus?: string | null;
  routeCode?: string | null;
  currentStopCode?: string | null;
  nextStop?: string | null;
  orderedRouteStops?: string[] | null;
  freedriveEnabled?: boolean | null;
  conversationUnreadCount?: number;
  conversationHasUnreadAlert?: boolean;
  timetable?: ShiftPlayerTimetableSummary | null;
};

function finiteNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fieldValues(player: MarkerOverlayPlayer, progressLabel: string) {
  const routeCode = player.routeCode?.trim() || null;
  const freeDrive = player.freedriveEnabled === true || routeCode === "0" || routeCode === "FD";
  const miles = finiteNumber(player.miles);
  const speed = finiteNumber(player.speedMph ?? player.speed);
  const vehicle =
    player.vehicle === null || player.vehicle === undefined || String(player.vehicle).trim() === ""
      ? null
      : String(player.vehicle).trim();
  return {
    username: player.name || "N/A",
    route: freeDrive ? "Free Drive" : routeCode ? `Route ${routeCode}` : "N/A",
    routeCompletion: freeDrive ? "N/A" : progressLabel,
    team: player.team?.trim() || "N/A",
    vehicle: vehicle ? `Vehicle ${vehicle}` : "N/A",
    miles: miles === null ? "N/A" : `${miles.toFixed(2)} mi`,
    speed: speed === null ? "N/A" : `${Math.round(speed)} mph`,
    scheduleAdherence: player.timetable
      ? `${timingStateLabel(player.timetable.timingState)} · ${formatDeviation(player.timetable.deviationSeconds)}`
      : "N/A",
  } satisfies Record<MarkerFieldKey, string>;
}

export function PlayerMarkerOverlayContent({
  player,
  preferences,
  example = false,
}: {
  player: MarkerOverlayPlayer;
  preferences: DispatchMapPreferences;
  example?: boolean;
}) {
  const progress = useMemo(
    () =>
      buildRouteProgressFromLiveData({
        orderedStops: player.orderedRouteStops,
        routeCode: player.routeCode,
        currentStop: player.currentStopCode,
        nextStop: player.nextStop,
      }),
    [player.currentStopCode, player.nextStop, player.orderedRouteStops, player.routeCode],
  );
  const values = fieldValues(
    player,
    example
      ? "62% complete"
      : progress.percent === null
        ? "N/A"
        : `${progress.percentLabel} complete`,
  );
  const imageSrc = getBusImageSrc(player.bus);
  const busName = prettifyBusName(player.bus) || "Bus preview unavailable";
  const previewDimensions = BUS_PREVIEW_DIMENSIONS[preferences.busPreview.size];
  const hasFields = MARKER_FIELD_ORDER.some((key) => preferences.fields[key].enabled);

  if (!preferences.busPreview.enabled && !hasFields) return null;

  return (
    <div
      className={`map-player-overlay__stack map-player-overlay__stack--${preferences.busPreview.anchor}${example ? " map-player-overlay__stack--example" : ""}`}
      style={
        {
          "--bus-preview-width": `${previewDimensions.width}px`,
          "--bus-preview-height": `${previewDimensions.height}px`,
          "--bus-preview-offset-x": `${preferences.busPreview.offsetX}px`,
          "--bus-preview-offset-y": `${preferences.busPreview.offsetY}px`,
        } as CSSProperties
      }
    >
      {preferences.busPreview.enabled ? (
        <div className="map-player-overlay__preview">
          {imageSrc ? (
            <img src={imageSrc} alt="" draggable={false} />
          ) : (
            <div className="map-player-overlay__preview-fallback">
              <BusFront aria-hidden="true" />
            </div>
          )}
          <span>{busName}</span>
        </div>
      ) : null}
      {hasFields ? (
        <div className="map-player-overlay__labels">
          {MARKER_FIELD_ORDER.map((key) => {
            const field = preferences.fields[key];
            if (!field.enabled) return null;
            return (
              <span
                key={key}
                className={`map-player-overlay__field map-player-overlay__field--${key}`}
                style={{ color: field.color, fontSize: `${MARKER_TEXT_SIZE_PX[field.size]}px` }}
              >
                {values[key]}
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function PlayerMarkerOverlay({
  player,
  preferences,
  dotRadius,
  example = false,
}: {
  player: MarkerOverlayPlayer;
  preferences: DispatchMapPreferences;
  dotRadius: number;
  example?: boolean;
}) {
  const unreadCount = Math.max(0, Number(player.conversationUnreadCount || 0));
  return (
    <div
      className={`map-player-overlay-anchor${example ? " map-player-overlay-anchor--example" : ""}`}
      style={{ "--player-dot-radius": `${dotRadius}px` } as CSSProperties}
    >
      <PlayerMarkerOverlayContent player={player} preferences={preferences} example={example} />
      {!example && unreadCount > 0 ? (
        <span
          className={`map-player-unread-badge${player.conversationHasUnreadAlert ? " map-player-unread-badge--alert" : ""}`}
          aria-hidden="true"
        >
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      ) : null}
      {example ? <span className="map-player-overlay__example-dot" /> : null}
    </div>
  );
}
