import { useCallback, useEffect, useRef, useState } from "react";

export type DispatchMapDotSize = "small" | "medium" | "large";
export type MarkerFieldKey =
  | "username"
  | "route"
  | "routeCompletion"
  | "team"
  | "vehicle"
  | "miles"
  | "speed"
  | "scheduleAdherence";
export type MarkerTextSize = "compact" | "standard" | "large" | "xlarge";
export type BusPreviewSize = "small" | "medium" | "large";
export type BusPreviewAnchor = "left" | "center" | "right";

export type MarkerFieldPreference = {
  enabled: boolean;
  color: string;
  size: MarkerTextSize;
};

export type DispatchMapPreferences = {
  dotSize: DispatchMapDotSize;
  showStops: boolean;
  zoomToCursor: boolean;
  fields: Record<MarkerFieldKey, MarkerFieldPreference>;
  busPreview: {
    enabled: boolean;
    size: BusPreviewSize;
    anchor: BusPreviewAnchor;
    offsetX: number;
    offsetY: number;
  };
  avoidOverlap: boolean;
  allPlayerTrails: boolean;
};

export const MARKER_FIELD_ORDER: MarkerFieldKey[] = [
  "username",
  "route",
  "routeCompletion",
  "team",
  "vehicle",
  "miles",
  "speed",
  "scheduleAdherence",
];

export const MARKER_FIELD_LABELS: Record<MarkerFieldKey, string> = {
  username: "Username",
  route: "Route",
  routeCompletion: "Route completion",
  team: "Team",
  vehicle: "Vehicle",
  miles: "Miles",
  speed: "Speed",
  scheduleAdherence: "Schedule adherence",
};

export const MARKER_TEXT_SIZE_PX: Record<MarkerTextSize, number> = {
  compact: 10,
  standard: 12,
  large: 14,
  xlarge: 16,
};

export const BUS_PREVIEW_DIMENSIONS: Record<
  BusPreviewSize,
  { width: number; height: number }
> = {
  small: { width: 80, height: 45 },
  medium: { width: 112, height: 63 },
  large: { width: 144, height: 81 },
};

export const DEFAULT_DISPATCH_MAP_PREFERENCES: DispatchMapPreferences = {
  dotSize: "medium",
  showStops: true,
  zoomToCursor: true,
  fields: {
    username: { enabled: true, color: "#f8fafc", size: "standard" },
    route: { enabled: true, color: "#60a5fa", size: "standard" },
    routeCompletion: { enabled: false, color: "#4ade80", size: "compact" },
    team: { enabled: false, color: "#f8fafc", size: "compact" },
    vehicle: { enabled: false, color: "#fbbf24", size: "compact" },
    miles: { enabled: false, color: "#e2e8f0", size: "compact" },
    speed: { enabled: false, color: "#fb923c", size: "compact" },
    scheduleAdherence: { enabled: false, color: "#f8fafc", size: "standard" },
  },
  busPreview: {
    enabled: false,
    size: "medium",
    anchor: "center",
    offsetX: 0,
    offsetY: 10,
  },
  avoidOverlap: true,
  allPlayerTrails: false,
};

export const DISPATCH_MAP_PREFERENCES_EVENT =
  "net-dashboard-map-preferences-changed";

const STORAGE_KEY = "net-shifts.dispatch-map-display.v1";
const STORAGE_VERSION = 1;
const LEGACY_DOT_SIZE_KEY = "net-dashboard.dotSize";
const LEGACY_SHOW_STOPS_KEY = "net-dashboard.showStops";
const LEGACY_ZOOM_TO_CURSOR_KEY = "net-dashboard.zoomToCursor";

const isTextSize = (value: unknown): value is MarkerTextSize =>
  value === "compact" || value === "standard" || value === "large" || value === "xlarge";

const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

const clampOffset = (value: unknown, min: number, max: number, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, Math.round(parsed))) : fallback;
};

function cloneDefaults(): DispatchMapPreferences {
  return {
    ...DEFAULT_DISPATCH_MAP_PREFERENCES,
    fields: Object.fromEntries(
      MARKER_FIELD_ORDER.map((key) => [
        key,
        { ...DEFAULT_DISPATCH_MAP_PREFERENCES.fields[key] },
      ]),
    ) as Record<MarkerFieldKey, MarkerFieldPreference>,
    busPreview: { ...DEFAULT_DISPATCH_MAP_PREFERENCES.busPreview },
  };
}

function normalizePreferences(value: unknown): DispatchMapPreferences {
  const defaults = cloneDefaults();
  if (!value || typeof value !== "object") return defaults;
  const raw = value as Partial<DispatchMapPreferences>;
  const rawFields = raw.fields && typeof raw.fields === "object" ? raw.fields : {};
  const fields = Object.fromEntries(
    MARKER_FIELD_ORDER.map((key) => {
      const fallback = defaults.fields[key];
      const candidate = (rawFields as Partial<Record<MarkerFieldKey, Partial<MarkerFieldPreference>>>)[key];
      return [
        key,
        {
          enabled: typeof candidate?.enabled === "boolean" ? candidate.enabled : fallback.enabled,
          color: isHexColor(candidate?.color) ? candidate.color : fallback.color,
          size: isTextSize(candidate?.size) ? candidate.size : fallback.size,
        },
      ];
    }),
  ) as Record<MarkerFieldKey, MarkerFieldPreference>;
  const busPreview: Partial<DispatchMapPreferences["busPreview"]> =
    raw.busPreview && typeof raw.busPreview === "object" ? raw.busPreview : {};
  return {
    dotSize:
      raw.dotSize === "small" || raw.dotSize === "medium" || raw.dotSize === "large"
        ? raw.dotSize
        : defaults.dotSize,
    showStops: typeof raw.showStops === "boolean" ? raw.showStops : defaults.showStops,
    zoomToCursor:
      typeof raw.zoomToCursor === "boolean" ? raw.zoomToCursor : defaults.zoomToCursor,
    fields,
    busPreview: {
      enabled:
        typeof busPreview.enabled === "boolean"
          ? busPreview.enabled
          : defaults.busPreview.enabled,
      size:
        busPreview.size === "small" || busPreview.size === "medium" || busPreview.size === "large"
          ? busPreview.size
          : defaults.busPreview.size,
      anchor:
        busPreview.anchor === "left" || busPreview.anchor === "center" || busPreview.anchor === "right"
          ? busPreview.anchor
          : defaults.busPreview.anchor,
      offsetX: clampOffset(busPreview.offsetX, -120, 120, defaults.busPreview.offsetX),
      offsetY: clampOffset(busPreview.offsetY, 0, 80, defaults.busPreview.offsetY),
    },
    avoidOverlap:
      typeof raw.avoidOverlap === "boolean" ? raw.avoidOverlap : defaults.avoidOverlap,
    allPlayerTrails:
      typeof raw.allPlayerTrails === "boolean"
        ? raw.allPlayerTrails
        : defaults.allPlayerTrails,
  };
}

export function readDispatchMapPreferences(): DispatchMapPreferences {
  const defaults = cloneDefaults();
  if (typeof window === "undefined") return defaults;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return normalizePreferences(JSON.parse(stored));
    const dotSize = localStorage.getItem(LEGACY_DOT_SIZE_KEY);
    const showStops = localStorage.getItem(LEGACY_SHOW_STOPS_KEY);
    const zoomToCursor = localStorage.getItem(LEGACY_ZOOM_TO_CURSOR_KEY);
    return normalizePreferences({
      ...defaults,
      dotSize,
      showStops: showStops === "true" ? true : showStops === "false" ? false : defaults.showStops,
      zoomToCursor:
        zoomToCursor === "true" ? true : zoomToCursor === "false" ? false : defaults.zoomToCursor,
    });
  } catch {
    return defaults;
  }
}

export function storeDispatchMapPreferences(preferences: DispatchMapPreferences) {
  const normalized = normalizePreferences(preferences);
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: STORAGE_VERSION, ...normalized }),
    );
    localStorage.setItem(LEGACY_DOT_SIZE_KEY, normalized.dotSize);
    localStorage.setItem(LEGACY_SHOW_STOPS_KEY, String(normalized.showStops));
    localStorage.setItem(LEGACY_ZOOM_TO_CURSOR_KEY, String(normalized.zoomToCursor));
  } catch {
    // Keep the active in-memory preference when storage is unavailable.
  }
  window.dispatchEvent(
    new CustomEvent<DispatchMapPreferences>(DISPATCH_MAP_PREFERENCES_EVENT, {
      detail: normalized,
    }),
  );
  return normalized;
}

export function useDispatchMapPreferences() {
  const [preferences, setPreferences] = useState(readDispatchMapPreferences);
  const preferencesRef = useRef(preferences);

  useEffect(() => {
    const handleChange = (event: Event) => {
      const detail = (event as CustomEvent<DispatchMapPreferences>).detail;
      const next = normalizePreferences(detail);
      preferencesRef.current = next;
      setPreferences(next);
    };
    window.addEventListener(DISPATCH_MAP_PREFERENCES_EVENT, handleChange);
    return () => window.removeEventListener(DISPATCH_MAP_PREFERENCES_EVENT, handleChange);
  }, []);

  const updatePreferences = useCallback(
    (
      update:
        | Partial<DispatchMapPreferences>
        | ((current: DispatchMapPreferences) => DispatchMapPreferences),
    ) => {
      const current = preferencesRef.current;
      const next =
        typeof update === "function"
          ? update(current)
          : {
              ...current,
              ...update,
              fields: update.fields ? { ...current.fields, ...update.fields } : current.fields,
              busPreview: update.busPreview
                ? { ...current.busPreview, ...update.busPreview }
                : current.busPreview,
            };
      const stored = storeDispatchMapPreferences(next);
      preferencesRef.current = stored;
      setPreferences(stored);
    },
    [],
  );

  const resetPreferences = useCallback(() => {
    const stored = storeDispatchMapPreferences(cloneDefaults());
    preferencesRef.current = stored;
    setPreferences(stored);
  }, []);

  return { preferences, updatePreferences, resetPreferences };
}
