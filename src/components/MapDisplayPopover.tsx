import { useEffect } from "react";
import { BusFront, RotateCcw, Route, X } from "lucide-react";
import { PlayerMarkerOverlay } from "./PlayerMarkerOverlay";
import {
  MARKER_FIELD_LABELS,
  MARKER_FIELD_ORDER,
  type DispatchMapPreferences,
  type MarkerFieldKey,
  type MarkerTextSize,
} from "../map/mapDisplayPreferences";
import "./MapDisplayPopover.css";

const SAMPLE_PLAYER = {
  userId: -1,
  name: "sampleoperator",
  displayName: "Sample Operator",
  team: "Bus Operator",
  miles: 4.82,
  speedMph: 18,
  vehicle: "3100",
  bus: "2020 XDE40 No Wrap",
  routeCode: "1040",
  currentStopCode: "Central@Lynn",
  nextStop: "Central@Shawmut",
  timetable: {
    blockId: "B04",
    tripPublicId: "1040-12",
    timingState: "on_time" as const,
    deviationSeconds: 18,
    nextTimepoint: "Central@Shawmut",
  },
};

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className={`map-display-switch${checked ? " map-display-switch--on" : ""}`}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export default function MapDisplayPopover({
  preferences,
  dotRadius,
  trailCount,
  trailsLoading,
  trailsError,
  onUpdate,
  onReset,
  onClose,
}: {
  preferences: DispatchMapPreferences;
  dotRadius: number;
  trailCount: number;
  trailsLoading: boolean;
  trailsError: string | null;
  onUpdate: (update: Partial<DispatchMapPreferences>) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && !target.closest(".map-display-control")) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [onClose]);

  const updateField = (
    key: MarkerFieldKey,
    update: Partial<DispatchMapPreferences["fields"][MarkerFieldKey]>,
  ) => {
    onUpdate({
      fields: {
        ...preferences.fields,
        [key]: { ...preferences.fields[key], ...update },
      },
    });
  };

  return (
    <section className="map-display-popover" aria-label="Map display customization">
      <header className="map-display-popover__header">
        <div>
          <p>Quick access</p>
          <h2>Map Display</h2>
          <span>Applies to every player marker.</span>
        </div>
        <button type="button" className="map-display-popover__close" onClick={onClose} aria-label="Close map display">
          <X />
        </button>
      </header>

      <div className="map-display-popover__body">
        <section className="map-display-popover__preview-section">
          <div className="map-display-popover__section-heading">
            <div>
              <strong>Live example</strong>
              <span>Changes appear on the map immediately.</span>
            </div>
            <span className="map-display-popover__scope">All players</span>
          </div>
          <div className="map-display-popover__preview-canvas">
            <PlayerMarkerOverlay
              player={SAMPLE_PLAYER}
              preferences={preferences}
              dotRadius={dotRadius}
              example
            />
          </div>
        </section>

        <section className="map-display-popover__section">
          <div className="map-display-popover__section-heading">
            <div>
              <strong>Marker information</strong>
              <span>Choose the label, color, and scale for each value.</span>
            </div>
          </div>
          <div className="map-display-fields">
            {MARKER_FIELD_ORDER.map((key) => {
              const field = preferences.fields[key];
              return (
                <div className="map-display-field" key={key}>
                  <Switch
                    checked={field.enabled}
                    onChange={(enabled) => updateField(key, { enabled })}
                    label={`Show ${MARKER_FIELD_LABELS[key]}`}
                  />
                  <span className="map-display-field__label">{MARKER_FIELD_LABELS[key]}</span>
                  <label className="map-display-color" title={`${MARKER_FIELD_LABELS[key]} color`}>
                    <input
                      type="color"
                      value={field.color}
                      onChange={(event) => updateField(key, { color: event.target.value })}
                      aria-label={`${MARKER_FIELD_LABELS[key]} color`}
                    />
                  </label>
                  <select
                    value={field.size}
                    onChange={(event) => updateField(key, { size: event.target.value as MarkerTextSize })}
                    aria-label={`${MARKER_FIELD_LABELS[key]} text size`}
                    disabled={!field.enabled}
                  >
                    <option value="compact">Compact</option>
                    <option value="standard">Standard</option>
                    <option value="large">Large</option>
                    <option value="xlarge">Extra large</option>
                  </select>
                </div>
              );
            })}
          </div>
        </section>

        <section className="map-display-popover__section">
          <div className="map-display-popover__section-heading map-display-popover__section-heading--switch">
            <div className="map-display-popover__section-icon"><BusFront /></div>
            <div>
              <strong>Bus preview</strong>
              <span>Show the operator’s current bus above the dot.</span>
            </div>
            <Switch
              checked={preferences.busPreview.enabled}
              onChange={(enabled) => onUpdate({ busPreview: { ...preferences.busPreview, enabled } })}
              label="Show bus previews"
            />
          </div>
          <div className="map-display-control-grid">
            <label>
              <span>Size</span>
              <select
                value={preferences.busPreview.size}
                onChange={(event) =>
                  onUpdate({
                    busPreview: {
                      ...preferences.busPreview,
                      size: event.target.value as DispatchMapPreferences["busPreview"]["size"],
                    },
                  })
                }
                disabled={!preferences.busPreview.enabled}
              >
                <option value="small">Small</option>
                <option value="medium">Medium</option>
                <option value="large">Large</option>
              </select>
            </label>
            <label>
              <span>Anchor</span>
              <select
                value={preferences.busPreview.anchor}
                onChange={(event) =>
                  onUpdate({
                    busPreview: {
                      ...preferences.busPreview,
                      anchor: event.target.value as DispatchMapPreferences["busPreview"]["anchor"],
                    },
                  })
                }
                disabled={!preferences.busPreview.enabled}
              >
                <option value="left">Above left</option>
                <option value="center">Above center</option>
                <option value="right">Above right</option>
              </select>
            </label>
          </div>
          <div className="map-display-sliders">
            <label>
              <span>Horizontal offset <strong>{preferences.busPreview.offsetX}px</strong></span>
              <input
                type="range"
                min="-120"
                max="120"
                step="4"
                value={preferences.busPreview.offsetX}
                onChange={(event) =>
                  onUpdate({
                    busPreview: {
                      ...preferences.busPreview,
                      offsetX: Number(event.target.value),
                    },
                  })
                }
                disabled={!preferences.busPreview.enabled}
              />
            </label>
            <label>
              <span>Vertical gap <strong>{preferences.busPreview.offsetY}px</strong></span>
              <input
                type="range"
                min="0"
                max="80"
                step="2"
                value={preferences.busPreview.offsetY}
                onChange={(event) =>
                  onUpdate({
                    busPreview: {
                      ...preferences.busPreview,
                      offsetY: Number(event.target.value),
                    },
                  })
                }
                disabled={!preferences.busPreview.enabled}
              />
            </label>
          </div>
        </section>

        <section className="map-display-popover__section">
          <div className="map-display-popover__section-heading map-display-popover__section-heading--switch">
            <div className="map-display-popover__section-icon"><Route /></div>
            <div>
              <strong>Trails for everyone</strong>
              <span>
                {trailsError
                  ? "Trail feed unavailable"
                  : trailsLoading
                    ? "Loading current runs…"
                    : preferences.allPlayerTrails
                      ? `${trailCount} live ${trailCount === 1 ? "trail" : "trails"}`
                      : "Show active route and Free Drive movement."}
              </span>
            </div>
            <Switch
              checked={preferences.allPlayerTrails}
              onChange={(allPlayerTrails) => onUpdate({ allPlayerTrails })}
              label="Show trails for everyone"
            />
          </div>
          {trailsError && preferences.allPlayerTrails ? (
            <p className="map-display-popover__error">{trailsError}</p>
          ) : null}
          <div className="map-display-popover__toggle-row">
            <div>
              <strong>Avoid overlapping labels</strong>
              <span>Prioritize selected players, alerts, and unread messages.</span>
            </div>
            <Switch
              checked={preferences.avoidOverlap}
              onChange={(avoidOverlap) => onUpdate({ avoidOverlap })}
              label="Avoid overlapping labels"
            />
          </div>
        </section>

        <section className="map-display-popover__section">
          <div className="map-display-popover__section-heading">
            <div>
              <strong>Map basics</strong>
              <span>Existing navigation and marker controls.</span>
            </div>
          </div>
          <div className="map-display-control-grid map-display-control-grid--basics">
            <label>
              <span>Dot size</span>
              <select
                value={preferences.dotSize}
                onChange={(event) =>
                  onUpdate({ dotSize: event.target.value as DispatchMapPreferences["dotSize"] })
                }
              >
                <option value="small">Small</option>
                <option value="medium">Medium</option>
                <option value="large">Large</option>
              </select>
            </label>
            <div className="map-display-inline-toggle">
              <span>Stops</span>
              <Switch
                checked={preferences.showStops}
                onChange={(showStops) => onUpdate({ showStops })}
                label="Show stop markers"
              />
            </div>
            <div className="map-display-inline-toggle">
              <span>Zoom to cursor</span>
              <Switch
                checked={preferences.zoomToCursor}
                onChange={(zoomToCursor) => onUpdate({ zoomToCursor })}
                label="Zoom to cursor"
              />
            </div>
          </div>
        </section>
      </div>

      <footer className="map-display-popover__footer">
        <button type="button" onClick={onReset}>
          <RotateCcw /> Reset defaults
        </button>
      </footer>
    </section>
  );
}
