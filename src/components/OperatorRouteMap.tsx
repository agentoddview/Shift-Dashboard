import { LocateFixed, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import type { RouteRunDetail } from "../api/routeRuns";
import LiveMapMaplibre, { type LiveMapPlayer } from "../map/LiveMapMaplibre";
import { DEFAULT_DISPATCH_MAP_PREFERENCES } from "../map/mapDisplayPreferences";
import { worldToMapXY } from "../map/coords";
import { WORLD_BOUNDS } from "../map/worldBounds";
import type {
  ShiftOperatorRouteRun,
  ShiftPlayerPresence,
  ShiftTimetableTrip,
} from "../shifts";
import "maplibre-gl/dist/maplibre-gl.css";
import "../dashboardLayout.css";

type OperatorRouteMapProps = {
  userId: number;
  serverKey: string | null;
  presence: ShiftPlayerPresence | null;
  trip: ShiftTimetableTrip | null;
  routeRun: ShiftOperatorRouteRun | null;
  stale: boolean;
};

function finite(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function operatorPosition(presence: ShiftPlayerPresence | null) {
  const position = presence?.position;
  if (!position) return undefined;
  const mapX = finite(position.mapX ?? position.map_x);
  const mapY = finite(position.mapY ?? position.map_y);
  const worldX = finite(position.worldX ?? position.world_x ?? position.x);
  const worldZ = finite(position.worldZ ?? position.world_z ?? position.z);
  if (mapX === null && mapY === null && worldX === null && worldZ === null) return undefined;
  const derived = mapX === null && mapY === null && worldX !== null && worldZ !== null
    ? worldToMapXY({ x: worldX, z: worldZ }, { fallbackBounds: WORLD_BOUNDS })
    : null;
  return {
    mapX: mapX ?? derived?.[0] ?? 0,
    mapY: mapY ?? derived?.[1] ?? 0,
    x: worldX ?? undefined,
    y: worldZ ?? undefined,
  };
}

function asRouteRun(
  run: ShiftOperatorRouteRun | null,
  userId: number,
  serverKey: string | null,
): RouteRunDetail | null {
  if (!run) return null;
  return {
    id: String(run.id),
    game_slug: "bbs",
    session_id: null,
    route_code: run.routeCode,
    vehicle: run.vehicle,
    started_at: run.startedAt,
    ended_at: null,
    duration_s: null,
    point_count: run.points.length,
    user_id: userId,
    server_id: serverKey,
    currentStop: run.currentStop ?? null,
    nextStop: run.nextStop ?? null,
    points: run.points,
  };
}

const operatorMapPreferences = {
  ...DEFAULT_DISPATCH_MAP_PREFERENCES,
  showStops: true,
  zoomToCursor: true,
  avoidOverlap: false,
  allPlayerTrails: false,
  fields: {
    ...DEFAULT_DISPATCH_MAP_PREFERENCES.fields,
    username: { ...DEFAULT_DISPATCH_MAP_PREFERENCES.fields.username, enabled: true },
    route: { ...DEFAULT_DISPATCH_MAP_PREFERENCES.fields.route, enabled: true },
  },
};

export function OperatorRouteMap({
  userId,
  serverKey,
  presence,
  trip,
  routeRun,
  stale,
}: OperatorRouteMapProps) {
  const mapRef = useRef<MapLibreMap | null>(null);
  const [recenterNonce, setRecenterNonce] = useState(1);
  const [following, setFollowing] = useState(true);
  const routeCode = presence?.routeCode || trip?.routeCode || routeRun?.routeCode || null;
  const currentStop = presence?.currentStopCode || trip?.currentStop || routeRun?.currentStop || null;
  const nextStop = trip?.nextStop || presence?.timetable?.nextStop || routeRun?.nextStop || null;
  const orderedStops = useMemo(
    () => trip?.stops?.map((stop) => stop.stopName).filter(Boolean) || null,
    [trip?.stops],
  );
  const mapRun = useMemo(
    () => asRouteRun(routeRun, userId, serverKey),
    [routeRun, serverKey, userId],
  );
  const player = useMemo<LiveMapPlayer>(() => ({
    userId,
    name: presence?.username || `Operator ${userId}`,
    displayName: presence?.displayName || presence?.username || "Bus Operator",
    role: presence?.role || "Bus Operator",
    team: presence?.team || "Bus Operator",
    teamColor: presence?.teamColor || null,
    position: operatorPosition(presence),
    rank: presence?.rank || null,
    miles: presence?.miles ?? null,
    speedMph: presence?.speedMph ?? null,
    vehicle: presence?.vehicle ?? null,
    bus: presence?.bus ?? null,
    cash: presence?.cash ?? null,
    routeCode,
    currentStopCode: currentStop,
    nextStop,
    orderedRouteStops: orderedStops,
    freedriveEnabled: presence?.freedriveEnabled ?? null,
    timetable: presence?.timetable ?? null,
  }), [currentStop, nextStop, orderedStops, presence, routeCode, userId]);

  const positionMapX = player.position?.mapX;
  const positionMapY = player.position?.mapY;
  useEffect(() => {
    if (!following || stale || positionMapX == null || positionMapY == null) return;
    setRecenterNonce((value) => value + 1);
  }, [following, positionMapX, positionMapY, stale]);

  return (
    <div
      className="operator-route-map"
      aria-label="Your Lower Mystic route map"
      onPointerDownCapture={() => setFollowing(false)}
      onWheelCapture={() => setFollowing(false)}
      onTouchStartCapture={() => setFollowing(false)}
    >
      <LiveMapMaplibre
        className="operator-route-map__canvas"
        players={[player]}
        serverId={serverKey}
        selectedUserId={userId}
        activeRouteRunId={mapRun?.id ?? null}
        currentRouteRun={mapRun}
        selectedRouteRun={routeCode && routeCode !== "0" && routeCode !== "FD" ? mapRun : null}
        stopOverlayContext={routeCode ? { mode: "live", routeCode, currentStop, nextStop } : null}
        onSelectUserId={() => undefined}
        onSelectStopName={() => undefined}
        followSelected={following}
        centerOnUserRequest={{ userId, nonce: recenterNonce }}
        showStops
        zoomToCursor
        markerPreferences={operatorMapPreferences}
        guidanceAboveTrail
        mapRef={mapRef}
      />
      <div className="operator-route-map__controls" aria-label="Map controls">
        <button type="button" aria-label="Zoom in" onClick={() => mapRef.current?.easeTo({ zoom: (mapRef.current?.getZoom() || 0) + 1, duration: 180 })}><Plus /></button>
        <button type="button" aria-label="Zoom out" onClick={() => mapRef.current?.easeTo({ zoom: (mapRef.current?.getZoom() || 0) - 1, duration: 180 })}><Minus /></button>
        <button type="button" className={following ? "is-following" : ""} onClick={(event) => { event.stopPropagation(); setFollowing(true); setRecenterNonce((value) => value + 1); }}><LocateFixed /> {following ? "Following" : "Recenter"}</button>
      </div>
      {stale ? <div className="operator-route-map__stale"><strong>Map paused</strong><span>Live position and trail will resume when Lower Mystic reconnects.</span></div> : null}
    </div>
  );
}

export default OperatorRouteMap;
