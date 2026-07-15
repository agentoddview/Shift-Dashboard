import { useCallback } from "react";
import { getRouteRun, type RouteRunDetail } from "../api/routeRuns";
import { usePollingRouteRunQuery } from "./usePollingRouteRunQuery";

type UseRouteRunOptions = {
  enabled?: boolean;
  refetchIntervalMs?: number | false;
};

export function useRouteRun(
  shiftId: string | null,
  serverId: string | null,
  userId: number | null,
  runId: string | null,
  options?: UseRouteRunOptions,
) {
  const enabled =
    (options?.enabled ?? true) && Boolean(shiftId && serverId && userId !== null && runId);
  const queryKey = `${shiftId ?? "none"}:${serverId ?? "none"}:${userId ?? "none"}:${runId ?? "none"}`;
  const query = useCallback(
    (signal: AbortSignal) =>
      getRouteRun(
        shiftId as string,
        serverId as string,
        userId as number,
        runId as string,
        signal,
      ),
    [runId, serverId, shiftId, userId],
  );
  return usePollingRouteRunQuery<RouteRunDetail | null>(
    enabled,
    queryKey,
    query,
    options?.refetchIntervalMs ?? false,
  );
}
