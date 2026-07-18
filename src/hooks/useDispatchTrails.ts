import { useEffect, useState } from "react";
import {
  getDispatchTrails,
  type DispatchTrailPoint,
  type DispatchTrailRun,
} from "../api/dispatchTrails";

const POLL_INTERVAL_MS = 3000;

function mergePoints(current: DispatchTrailPoint[], incoming: DispatchTrailPoint[]) {
  if (incoming.length === 0) return current;
  const byId = new Map(current.map((point) => [point.id, point]));
  incoming.forEach((point) => byId.set(point.id, point));
  return Array.from(byId.values()).sort((a, b) => a.id - b.id);
}

export function useDispatchTrails(
  shiftId: string | null,
  serverId: string | null,
  enabled: boolean,
) {
  const [runs, setRuns] = useState<DispatchTrailRun[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled || !shiftId || !serverId) {
      setRuns([]);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let timer: number | null = null;
    let cursor: number | null = null;
    let controller: AbortController | null = null;
    const cache = new Map<number, DispatchTrailRun>();

    const poll = async () => {
      if (cancelled) return;
      controller?.abort();
      controller = new AbortController();
      if (cursor === null) setLoading(true);
      try {
        const response = await getDispatchTrails(
          shiftId,
          serverId,
          cursor,
          controller.signal,
        );
        if (cancelled) return;
        const activeUserIds = new Set(response.activeRuns.map((run) => run.userId));
        Array.from(cache.keys()).forEach((userId) => {
          if (!activeUserIds.has(userId)) cache.delete(userId);
        });
        response.activeRuns.forEach((run) => {
          const existing = cache.get(run.userId);
          const shouldReset = run.reset || !existing || existing.runId !== run.runId;
          cache.set(run.userId, {
            ...run,
            reset: false,
            points: shouldReset ? run.points : mergePoints(existing.points, run.points),
          });
        });
        cursor = response.nextAfterPointId;
        setRuns(Array.from(cache.values()).sort((a, b) => a.userId - b.userId));
        setError(null);
        setLoading(false);
        if (response.hasMore) {
          void poll();
          return;
        }
      } catch (caught) {
        if (cancelled || (caught instanceof DOMException && caught.name === "AbortError")) return;
        cache.clear();
        setRuns([]);
        setError(caught instanceof Error ? caught.message : "Unable to load live trails.");
        setLoading(false);
      }
      timer = window.setTimeout(() => void poll(), POLL_INTERVAL_MS);
    };

    void poll();
    return () => {
      cancelled = true;
      controller?.abort();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [enabled, serverId, shiftId]);

  return { runs, error, loading };
}
