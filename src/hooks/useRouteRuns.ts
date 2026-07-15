import { useCallback } from "react";
import { getRouteRuns, type RouteRunSummary } from "../api/routeRuns";
import { usePollingRouteRunQuery } from "./usePollingRouteRunQuery";

export function useRouteRuns(
  shiftId: string | null,
  serverId: string | null,
  userId: number | null,
  hours = 24,
) {
  const enabled = Boolean(shiftId && serverId && userId !== null);
  const queryKey = `${shiftId ?? "none"}:${serverId ?? "none"}:${userId ?? "none"}:${hours}`;
  const query = useCallback(
    (signal: AbortSignal) =>
      getRouteRuns(shiftId as string, serverId as string, userId as number, hours, signal),
    [hours, serverId, shiftId, userId],
  );
  return usePollingRouteRunQuery<RouteRunSummary[]>(enabled, queryKey, query, 30_000);
}
