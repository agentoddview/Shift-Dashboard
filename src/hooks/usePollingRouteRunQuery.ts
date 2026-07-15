import { useCallback, useEffect, useState } from "react";

export type RouteRunQueryResult<T> = {
  data: T | undefined;
  isLoading: boolean;
  isFetched: boolean;
  error: Error | null;
};

type KeyedRouteRunQueryResult<T> = RouteRunQueryResult<T> & {
  queryKey: string | null;
};

export function usePollingRouteRunQuery<T>(
  enabled: boolean,
  queryKey: string,
  query: (signal: AbortSignal) => Promise<T>,
  intervalMs: number | false,
): RouteRunQueryResult<T> {
  const [state, setState] = useState<KeyedRouteRunQueryResult<T>>({
    data: undefined,
    isLoading: false,
    isFetched: false,
    error: null,
    queryKey: null,
  });

  const runQuery = useCallback(query, [query]);

  useEffect(() => {
    if (!enabled) {
      setState({ data: undefined, isLoading: false, isFetched: false, error: null, queryKey: null });
      return;
    }

    let cancelled = false;
    let running = false;
    let controller: AbortController | null = null;
    setState({ data: undefined, isLoading: true, isFetched: false, error: null, queryKey });

    const run = async () => {
      if (running) return;
      running = true;
      controller = new AbortController();
      try {
        const data = await runQuery(controller.signal);
        if (!cancelled) {
          setState({ data, isLoading: false, isFetched: true, error: null, queryKey });
        }
      } catch (nextError) {
        if (!cancelled && !(nextError instanceof DOMException && nextError.name === "AbortError")) {
          const error = nextError instanceof Error ? nextError : new Error("Route run request failed.");
          setState((current) => ({
            ...current,
            isLoading: false,
            isFetched: true,
            error,
            queryKey,
          }));
        }
      } finally {
        running = false;
      }
    };

    void run();
    const interval = intervalMs === false ? null : window.setInterval(() => void run(), intervalMs);
    return () => {
      cancelled = true;
      controller?.abort();
      if (interval !== null) window.clearInterval(interval);
    };
  }, [enabled, intervalMs, queryKey, runQuery]);

  if (!enabled) {
    return { data: undefined, isLoading: false, isFetched: false, error: null };
  }
  if (state.queryKey !== queryKey) {
    return { data: undefined, isLoading: true, isFetched: false, error: null };
  }
  return state;
}
