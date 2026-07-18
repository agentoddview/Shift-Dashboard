import React, { useEffect, useMemo, useState } from "react";
import type { Player } from "../dashboard";
import { normalizeStopNameKey } from "../map/routeStopOrdering";
import { getShiftDispatchTimetableTrip, type ShiftTimetableStopTime } from "../shifts";
import { useTheme } from "../ThemeContext";
import { buildRouteProgressFromLiveData, resolveOrderedRouteStops } from "../routeProgress/routeProgress";
import { getBusImageSrc, prettifyBusName } from "../utils/busImages";
import { formatDeviation, formatLocalTime, normalizeTimingState, timingStateLabel } from "../utils/timetable";
import "./RouteTimelineMenu.css";

export type RouteTimelineMenuProps = {
  shiftId: string | null;
  stale?: boolean;
  player: Player | null;
  onSelectStop?: (stopName: string) => void;
};

const hasValue = (value: string | null | undefined) => typeof value === "string" && value.trim().length > 0;

export const RouteTimelineMenu: React.FC<RouteTimelineMenuProps> = ({
  shiftId,
  stale = false,
  player,
  onSelectStop,
}) => {
  const { theme } = useTheme();
  const [tripStops, setTripStops] = useState<ShiftTimetableStopTime[]>([]);

  const routeCode = hasValue(player?.routeCode) ? player!.routeCode!.trim() : null;
  const currentStop = player?.currentStopCode?.trim() || null;
  const nextStop = player?.nextStop?.trim() || null;
  const vehicleValue = player?.vehicle == null || player.vehicle === "" ? "N/A" : String(player.vehicle);
  const prettyBus = prettifyBusName(player?.bus)?.replace(/^bus\s+/i, "") ?? "N/A";
  const busImageSrc = getBusImageSrc(player?.bus ?? null);
  const currentSpeed =
    typeof player?.speed === "number" ? player.speed
      : typeof player?.speedMph === "number" ? player.speedMph
        : null;

  const orderedStops = useMemo<string[]>(() => {
    if (!player) return [];
    return resolveOrderedRouteStops({
      orderedStops: player.orderedRouteStops as string[] | null | undefined,
      routeCode: player.routeCode ?? null,
    });
  }, [player]);

  const routeProgressSnapshot = useMemo(() => {
    if (orderedStops.length === 0) return null;
    return buildRouteProgressFromLiveData({
      orderedStops,
      routeCode,
      currentStop,
      nextStop,
    });
  }, [orderedStops, currentStop, nextStop, routeCode]);

  const routeTitle = useMemo(() => {
    if (orderedStops.length < 2) return null;
    return `${orderedStops[0]} to ${orderedStops[orderedStops.length - 1]}`;
  }, [orderedStops]);

  const isDeadhead = routeProgressSnapshot?.isDeadheading === true && !!nextStop;
  const timetable = player?.timetable ?? null;

  useEffect(() => {
    const tripId = timetable?.tripId;
    if (!shiftId || tripId === null || tripId === undefined) {
      setTripStops([]);
      return;
    }
    if (stale) return;
    let cancelled = false;
    const loadStops = () => void getShiftDispatchTimetableTrip(shiftId, tripId)
      .then((response) => { if (!cancelled) setTripStops(response.trip.stops || []); })
      .catch(() => { /* Keep the last verified stop snapshot without interrupting Route Map. */ });
    loadStops();
    const interval = window.setInterval(loadStops, 5_000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [shiftId, stale, timetable?.tripId]);

  const tripStopsByName = useMemo(() => new Map(
    tripStops.map((stop) => [normalizeStopNameKey(stop.stopName), stop] as const),
  ), [tripStops]);

  const rootClassName =
    theme === "light" ? "rt-menu rt-menu--light" : "rt-menu rt-menu--dark";

  return (
    <section className={rootClassName} aria-label="Route Map">
      <div className="rt-menu__scroll">
        {!player || !routeCode ? (
          <div className="rt-menu__empty">
            <p className="rt-menu__empty-title">No active route to display</p>
            <p className="rt-menu__empty-copy">
              Select a player on the map who is currently on a route to view their route progress.
            </p>
          </div>
        ) : (
          <div className="rt-menu__content">
            {busImageSrc && (
              <div className="rt-menu__bus-hero">
                <img src={busImageSrc} alt={prettyBus} className="rt-menu__bus-img" />
                <span className="rt-menu__bus-label">{prettyBus}</span>
              </div>
            )}

            <div className="rt-menu__route-header">
              <div className="rt-menu__route-header-top">
                <span className="rt-menu__route-badge">{routeCode}</span>
                <p className="rt-menu__route-title">{routeTitle ?? "Route"}</p>
              </div>
              <div className="rt-menu__route-meta">
                <span>{prettyBus}</span>
                {vehicleValue !== "N/A" && <span># Vehicle {vehicleValue}</span>}
                {currentSpeed !== null && <span>{Math.round(currentSpeed)} mph</span>}
              </div>
            </div>

            {isDeadhead ? (
              <div className="rt-menu__next-stop rt-menu__next-stop--deadhead">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                <span>Deadheading to {nextStop}.</span>
              </div>
            ) : nextStop ? (
              <div className="rt-menu__next-stop">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fb923c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                <span>The next stop is {nextStop}.</span>
              </div>
            ) : null}

            {timetable ? (
              <div className={`rt-menu__schedule rt-menu__schedule--${normalizeTimingState(timetable.timingState)}`}>
                <div>
                  <small>Schedule</small>
                  <strong>{timingStateLabel(timetable.timingState)} · {formatDeviation(timetable.deviationSeconds)}</strong>
                </div>
                <div>
                  <small>Next timepoint</small>
                  <strong>{timetable.nextTimepoint || "N/A"}</strong>
                  <span>Due {formatLocalTime(timetable.nextTimepointScheduledAt)}{timetable.etaAt ? ` · ETA ${formatLocalTime(timetable.etaAt)}` : ""}</span>
                </div>
              </div>
            ) : null}

            {orderedStops.length > 0 && routeProgressSnapshot ? (
              <div className="rt-menu__stop-list">
                {orderedStops.map((stop, idx) => {
                  const color = routeProgressSnapshot.colors[idx] ?? "grey";
                  const prevColor = idx > 0 ? (routeProgressSnapshot.colors[idx - 1] ?? "grey") : color;
                  const nextColor = idx < orderedStops.length - 1 ? (routeProgressSnapshot.colors[idx + 1] ?? "grey") : color;
                  const topLineColor = idx === 0 ? "transparent" : (prevColor === "green" && color === "green" ? "green" : prevColor === "green" && color !== "green" ? "orange" : color === "green" ? "green" : "grey");
                  const bottomLineColor = idx === orderedStops.length - 1 ? "transparent" : (color === "green" && nextColor === "green" ? "green" : color === "green" && nextColor !== "green" ? "orange" : "grey");
                  const isCurrent = idx === routeProgressSnapshot.currentStopIndex;
                  const isNext = idx === routeProgressSnapshot.nextStopIndex;
                  const stopTiming = tripStopsByName.get(normalizeStopNameKey(stop))
                    || tripStops.find((candidate) => candidate.stopSequence === idx || candidate.stopSequence === idx + 1)
                    || null;

                  return (
                    <div
                      key={`${stop}-${idx}`}
                      className="rt-menu__stop"
                      onClick={() => onSelectStop?.(stop)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelectStop?.(stop); }}
                    >
                      <div className="rt-menu__line-col">
                        <div
                          className={`rt-menu__line-seg ${topLineColor === "transparent" ? "" : `rt-menu__line-${topLineColor}`}`}
                          style={topLineColor === "transparent" ? { background: "transparent" } : undefined}
                        />
                        <div className={`rt-menu__dot rt-menu__dot-${color}${isCurrent ? " rt-menu__dot--current" : isNext ? " rt-menu__dot--next" : ""}`} />
                        <div
                          className={`rt-menu__line-seg ${bottomLineColor === "transparent" ? "" : `rt-menu__line-${bottomLineColor}`}`}
                          style={bottomLineColor === "transparent" ? { background: "transparent" } : undefined}
                        />
                      </div>
                      <span className={`rt-menu__stop-name rt-menu__stop-name-${color}`}>
                        {stop}
                      </span>
                      {stopTiming ? <span className={`rt-menu__stop-times rt-menu__stop-times--${normalizeTimingState(stopTiming.timingState)}`}>
                        <small>Sched A {formatLocalTime(stopTiming.scheduledArrivalAt)} · D {formatLocalTime(stopTiming.scheduledDepartureAt)}</small>
                        <strong>Actual A {formatLocalTime(stopTiming.actualArrivalAt)} · D {formatLocalTime(stopTiming.actualDepartureAt)}</strong>
                        <b>{formatDeviation(stopTiming.deviationSeconds)}</b>
                      </span> : <span className="rt-menu__stop-times"><small>Sched —</small><strong>Actual —</strong></span>}
                      {isCurrent && (
                        <span className="rt-menu__stop-status" style={{ color: "#22c55e" }}>Current</span>
                      )}
                      {isNext && !isCurrent && (
                        <span className="rt-menu__stop-status" style={{ color: "#fb923c" }}>Next</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rt-menu__empty">
                <p>No route stop data available.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default RouteTimelineMenu;
