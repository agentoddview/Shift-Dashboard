import { useCallback } from "react";
import { getCurrentRouteRun, type RouteRunDetail } from "../api/routeRuns";
import { usePollingRouteRunQuery } from "./usePollingRouteRunQuery";

export function useCurrentRouteRun(
  shiftId: string | null,
  serverId: string | null,
  userId: number | null,
) {
  const enabled = Boolean(shiftId && serverId && userId !== null);
  const queryKey = `${shiftId ?? "none"}:${serverId ?? "none"}:${userId ?? "none"}`;
  const query = useCallback(
    (signal: AbortSignal) =>
      getCurrentRouteRun(shiftId as string, serverId as string, userId as number, signal),
    [serverId, shiftId, userId],
  );
  return usePollingRouteRunQuery<RouteRunDetail | null>(enabled, queryKey, query, 3_000);
}
