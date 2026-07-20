import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import LiveMapMaplibre, {
  type DotSize,
  type LiveMapPlayer,
} from "./map/LiveMapMaplibre";
import type { Map as MapLibreMap } from "maplibre-gl";
import { Maximize2, Minus, Plus, RotateCcw, SlidersHorizontal } from "lucide-react";
import { parseOrderedStops } from "./map/routeStopOrdering";
import type { RouteRunDetail } from "./api/routeRuns";
import { useDispatchMapPreferences } from "./map/mapDisplayPreferences";
import { useDispatchTrails } from "./hooks/useDispatchTrails";
import MapDisplayPopover from "./components/MapDisplayPopover";
import type { ShiftPlayerTimetableSummary } from "./shifts";

export type LiveMapPlayerRecord = {
  userId: number;
  username: string;
  displayName: string;
  role: string;
  team: string;
  teamColor: string | null;
  rank: string | null;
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
  cash: number | null;
  position?: {
    worldX: number | null;
    worldZ: number | null;
    mapX: number | null;
    mapY: number | null;
  } | null;
};

export type Server = {
  serverId: string;
  placeId: number | null;
  jobId: string | null;
  updatedAt: string;
  players: LiveMapPlayerRecord[];
};

export type StopOverlayContext =
  | {
      mode: "live";
      routeCode: string | null;
      currentStop: string | null;
      nextStop: string | null;
    }
  | {
      mode: "run";
      routeCode: string;
      currentStop: string | null;
      nextStop: string | null;
      runId: string;
    };

export type LiveMapProps = {
  shiftId?: string | null;
  servers: Server[];
  highlightedPlayerId: number | null;
  selectedStopName?: string | null;
  activeRouteRunId?: string | null;
  currentRouteRun?: RouteRunDetail | null;
  selectedRouteRun?: RouteRunDetail | null;
  stopOverlayContext?: StopOverlayContext | null;
  onSelectPlayer?: (value: number | null | ((prev: number | null) => number | null)) => void;
  onPlayerContextMenu?: (context: { userId: number; clientX: number; clientY: number }) => void;
  onSelectStop?: (stopName: string | null) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onExitFullscreen?: () => void;
  followSelected?: boolean;
  centerOnPlayerRequest?: { userId: number; nonce: number } | null;
  centerOnStopRequest?: { stopName: string; nonce: number } | null;
  resetViewRequest?: number;
  resizeKey?: number;
  controlsTopOffset?: number;
};

const DOT_SIZE_MAP: Record<DotSize, number> = {
  small: 5,
  medium: 6,
  large: 7,
};

const LiveMap: React.FC<LiveMapProps> = ({
  shiftId = null,
  servers,
  highlightedPlayerId,
  selectedStopName = null,
  activeRouteRunId = null,
  currentRouteRun = null,
  selectedRouteRun = null,
  stopOverlayContext = null,
  onSelectPlayer,
  onPlayerContextMenu,
  onSelectStop,
  isFullscreen = false,
  onToggleFullscreen,
  onExitFullscreen,
  followSelected = false,
  centerOnPlayerRequest = null,
  centerOnStopRequest = null,
  resetViewRequest,
  resizeKey,
  controlsTopOffset = 0,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const { preferences, updatePreferences, resetPreferences } = useDispatchMapPreferences();
  const mapRef = useRef<MapLibreMap | null>(null);
  const defaultViewRef = useRef<{ center: [number, number]; zoom: number } | null>(null);
  const boundsRef = useRef<maplibregl.LngLatBoundsLike | null>(null);

  const currentServer = servers[0];
  const trailsQuery = useDispatchTrails(
    shiftId,
    currentServer?.serverId ?? null,
    preferences.allPlayerTrails,
  );
  const playersWithPos =
    currentServer?.players?.filter(
      (p) => p.position?.mapX !== null && p.position?.mapY !== null
    ) || [];

  const mapPlayers = useMemo<LiveMapPlayer[]>(() => {
    if (!currentServer?.players) return [];
    return currentServer.players.map((player) => {
      const livePlayer = player as typeof player & {
        currentStop?: string | null;
        nextStop?: string | null;
        routeStops?: unknown;
        orderedStops?: unknown;
        routeStopOrder?: unknown;
        routeStopOrdering?: unknown;
      };
      const mapX = player.position?.mapX;
      const mapY = player.position?.mapY;
      const position =
        typeof mapX === "number" && typeof mapY === "number"
          ? {
              mapX,
              mapY,
              x: typeof player.position?.worldX === "number" ? player.position.worldX : undefined,
              y: typeof player.position?.worldZ === "number" ? player.position.worldZ : undefined,
            }
          : undefined;
      const orderedRouteStops =
        parseOrderedStops(player.orderedRouteStops) ??
        parseOrderedStops(livePlayer.orderedStops) ??
        parseOrderedStops(livePlayer.routeStops) ??
        parseOrderedStops(livePlayer.routeStopOrder) ??
        parseOrderedStops(livePlayer.routeStopOrdering);

      return {
        userId: player.userId,
        name: player.username,
        displayName: player.displayName,
        role: player.role,
        team: player.team,
        teamColor: player.teamColor,
        position,
        rank: player.rank,
        miles: player.miles ?? null,
        speed: player.speed ?? null,
        speedMph: player.speedMph ?? null,
        vehicle: player.vehicle ?? null,
        bus: player.bus ?? null,
        cash: player.cash ?? null,
        routeCode: player.routeCode ?? null,
        currentStopCode: player.currentStopCode ?? livePlayer.currentStop ?? null,
        nextStop: player.nextStop ?? livePlayer.nextStop ?? null,
        orderedRouteStops,
        freedriveEnabled: player.freedriveEnabled ?? null,
        conversationUnreadCount: player.conversationUnreadCount ?? 0,
        conversationHasUnreadAlert: player.conversationHasUnreadAlert ?? false,
        timetable: player.timetable ?? null,
      };
    });
  }, [currentServer]);

  const dotRadius = DOT_SIZE_MAP[preferences.dotSize];
  const hasServers = servers.length > 0;
  const handleSelectUserId = useCallback(
    (userId: number | null) => {
      if (!onSelectPlayer) return;
      onSelectPlayer(userId);
    },
    [onSelectPlayer]
  );

  const handleSelectStopName = useCallback(
    (stopName: string | null) => {
      if (!onSelectStop) return;
      onSelectStop(stopName);
    },
    [onSelectStop]
  );

  const handleResetView = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const bounds = boundsRef.current;
    if (bounds) {
      map.fitBounds(bounds, { padding: 40, duration: 450 });
    }
  }, []);

  useEffect(() => {
    if (resizeKey === undefined) return;
    const map = mapRef.current;
    if (!map) return;
    requestAnimationFrame(() => {
      map.resize();
    });
  }, [resizeKey]);

  const handleZoomIn = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: Math.min(map.getMaxZoom(), map.getZoom() + 1), duration: 200 });
  }, []);

  const handleZoomOut = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: Math.max(map.getMinZoom(), map.getZoom() - 1), duration: 200 });
  }, []);

  const mapContent = (
    <div className="map-wrapper map-wrapper--bare">
      <div className="map-container">
        <LiveMapMaplibre
          className="map-viewport"
          players={mapPlayers}
          serverId={currentServer?.serverId ?? null}
          selectedUserId={highlightedPlayerId}
          selectedStopName={selectedStopName}
          activeRouteRunId={activeRouteRunId}
          currentRouteRun={currentRouteRun}
          selectedRouteRun={selectedRouteRun}
          stopOverlayContext={stopOverlayContext}
          onSelectUserId={handleSelectUserId}
          onPlayerContextMenu={onPlayerContextMenu}
          onSelectStopName={handleSelectStopName}
          followSelected={followSelected}
          centerOnUserRequest={centerOnPlayerRequest}
          centerOnStopRequest={centerOnStopRequest}
          resetViewRequest={resetViewRequest}
          dotRadius={dotRadius}
          zoomToCursor={preferences.zoomToCursor}
          showStops={preferences.showStops}
          markerPreferences={preferences}
          allPlayerTrails={trailsQuery.runs}
          mapRef={mapRef}
          defaultViewRef={defaultViewRef}
          boundsRef={boundsRef}
        />
        <div className="map-overlay">
          {!hasServers && <div className="muted small map-empty">No shift server available.</div>}
          {playersWithPos.length === 0 && hasServers && (
            <div className="muted small map-empty">No player coordinates for this server.</div>
          )}
        </div>
        <div className="map-overlay-ui" style={{ top: `${12 + Math.max(0, controlsTopOffset)}px` }}>
          <div className="map-controls">
            <button onClick={handleZoomIn} title="Zoom in">
              <Plus size={16} />
            </button>
            <button onClick={handleZoomOut} title="Zoom out">
              <Minus size={16} />
            </button>
            <button onClick={handleResetView} title="Reset view">
              <RotateCcw size={16} />
            </button>
            <button
              onClick={onToggleFullscreen}
              title={isFullscreen ? "Exit full screen" : "Full screen"}
            >
              <Maximize2 size={16} />
            </button>
            <div className="map-display-control">
              <button
                onClick={() => setShowSettings((value) => !value)}
                title="Customize map display"
                aria-label="Customize map display"
                aria-expanded={showSettings}
              >
                <SlidersHorizontal size={16} />
              </button>
              {showSettings ? (
                <MapDisplayPopover
                  preferences={preferences}
                  dotRadius={dotRadius}
                  trailCount={trailsQuery.runs.length}
                  trailsLoading={trailsQuery.loading}
                  trailsError={trailsQuery.error}
                  onUpdate={updatePreferences}
                  onReset={resetPreferences}
                  onClose={() => setShowSettings(false)}
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div className="map-fullscreen-overlay" onClick={onExitFullscreen}>
        <div className="map-fullscreen-inner" onClick={(e) => e.stopPropagation()}>
          {mapContent}
        </div>
      </div>
    );
  }

  return mapContent;
};

export default LiveMap;
