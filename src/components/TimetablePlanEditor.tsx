import {
  AlertTriangle,
  Check,
  ChevronRight,
  FileClock,
  LoaderCircle,
  Save,
  ShieldCheck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "../ThemeContext";
import {
  createShiftTimetablePatternRevision,
  getShiftTimetable,
  getShiftTimetableCalibration,
  getShiftTimetablePatterns,
  publishShiftTimetable,
  updateShiftTimetableDraft,
  type ShiftTimetablePattern,
  type ShiftTimetablePatternStop,
  type ShiftTimetablePlanDraft,
  type ShiftTimetableDefinition,
  type ShiftTimetableCalibrationSuggestion,
  type ShiftTimetableRouteFamily,
} from "../shifts";
import { formatDurationSeconds, formatLocalDateTime } from "../utils/timetable";

type EditorTab = "service" | "patterns";

type TimetablePlanEditorProps = {
  shiftId: string;
  disabled: boolean;
  onClose: () => void;
  onChanged: () => void;
};

function routeDraft(
  route: ShiftTimetableRouteFamily & {
    outboundPattern?: ShiftTimetablePattern | null;
    inboundPattern?: ShiftTimetablePattern | null;
  },
) {
  const outboundRouteCode = route.outboundRouteCode || route.outboundPattern?.routeCode || "";
  const inboundRouteCode = route.inboundRouteCode || route.inboundPattern?.routeCode || "";
  return {
    routeFamily: route.routeFamily,
    enabled: route.enabled !== false,
    headwaySeconds: Math.max(60, Number(route.headwaySeconds) || 900),
    outboundHeadwaySeconds: route.outboundHeadwaySeconds ?? null,
    inboundHeadwaySeconds: route.inboundHeadwaySeconds ?? null,
    recoverySeconds: route.recoverySeconds ?? null,
    outboundRouteCode,
    inboundRouteCode,
    requiredBuses: route.requiredBuses,
    status: route.status,
  } satisfies ShiftTimetableRouteFamily;
}

function secondsInput(value: number | null | undefined) {
  return Math.max(0, Math.round(Number(value) || 0));
}

function numberFromInput(value: string, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function patternWarningText(warning: string | Record<string, unknown>) {
  if (typeof warning === "string") return warning;
  const type = typeof warning.type === "string" ? warning.type.replace(/_/g, " ") : "Import warning";
  const endpoint = typeof warning.endpoint === "string" ? ` at ${warning.endpoint}` : "";
  const distance = Number(warning.distanceWorld);
  const adjustment = Number(warning.adjustmentSeconds);
  const details = [
    Number.isFinite(distance) ? `${Math.round(distance)} world studs` : null,
    Number.isFinite(adjustment) ? `${Math.round(adjustment)}s correction` : null,
  ].filter(Boolean).join(" · ");
  return `${type}${endpoint}${details ? `: ${details}` : ""}`;
}

function PatternAudit({ pattern }: { pattern: ShiftTimetablePattern }) {
  const audit = pattern.audit;
  const needsReview = pattern.needsEndpointReview ?? pattern.stops.some((stop) => stop.requiresReview);
  const maximumSnap = pattern.stops.reduce<number | null>((maximum, stop) => {
    const distance = stop.snapDistanceWorld ?? stop.snapDistanceStuds;
    if (typeof distance !== "number") return maximum;
    return maximum === null ? distance : Math.max(maximum, distance);
  }, null);
  const warnings = audit?.warnings ?? pattern.warnings ?? [];
  const stats = [
    ["Trace points", audit?.sourcePointCount ?? "—"],
    ["Stops resolved", audit?.resolvedStopCount ?? pattern.stops.length],
    ["Largest sample gap", audit?.maximumSampleGapSeconds == null ? "—" : `${audit.maximumSampleGapSeconds.toFixed(1)}s`],
    ["Largest stop snap", (audit?.maximumSnapDistanceStuds ?? maximumSnap) == null ? "—" : `${Math.round(audit?.maximumSnapDistanceStuds ?? maximumSnap ?? 0)} studs`],
  ];
  return (
    <section className="timetable-pattern-audit" aria-label="Import audit">
      <header>
        <div>
          <p>Import audit</p>
          <h4>Recorded trace validation</h4>
        </div>
        <span className={needsReview ? "timetable-badge timetable-badge--warning" : "timetable-badge timetable-badge--ok"}>
          {needsReview ? <AlertTriangle size={13} /> : <Check size={13} />}
          {needsReview ? "Endpoint review" : "Validated"}
        </span>
      </header>
      <div className="timetable-pattern-audit__stats">
        {stats.map(([label, value]) => (
          <div key={String(label)}><small>{label}</small><strong>{value}</strong></div>
        ))}
      </div>
      {warnings.length ? (
        <ul>{warnings.map((warning, index) => { const text = patternWarningText(warning); return <li key={`${index}-${text}`}>{text}</li>; })}</ul>
      ) : null}
    </section>
  );
}

export default function TimetablePlanEditor({
  shiftId,
  disabled,
  onClose,
  onChanged,
}: TimetablePlanEditorProps) {
  const { theme } = useTheme();
  const [tab, setTab] = useState<EditorTab>("service");
  const [plan, setPlan] = useState<ShiftTimetablePlanDraft | null>(null);
  const [patterns, setPatterns] = useState<ShiftTimetablePattern[]>([]);
  const [leadTimeSeconds, setLeadTimeSeconds] = useState(300);
  const [routes, setRoutes] = useState<ShiftTimetableRouteFamily[]>([]);
  const [selectedRouteCode, setSelectedRouteCode] = useState<string | null>(null);
  const [patternStops, setPatternStops] = useState<ShiftTimetablePatternStop[]>([]);
  const [dirtyOffsets, setDirtyOffsets] = useState<Set<string>>(() => new Set());
  const [allowancePercent, setAllowancePercent] = useState(10);
  const [recoverySeconds, setRecoverySeconds] = useState(120);
  const [revisionNote, setRevisionNote] = useState("");
  const [calibration, setCalibration] = useState<ShiftTimetableCalibrationSuggestion | null>(null);
  const [calibrationLoading, setCalibrationLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<"save" | "publish" | "revision" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [definition, nextPatterns] = await Promise.all([
        getShiftTimetable(shiftId),
        getShiftTimetablePatterns(),
      ]);
      setPlan({ ...definition.plan, routes: definition.routes || [] });
      setLeadTimeSeconds(Math.max(0, Number(definition.plan.leadTimeSeconds) || 300));
      setRoutes((definition.routes || []).map(routeDraft));
      setPatterns(nextPatterns);
      setSelectedRouteCode((current) =>
        current && nextPatterns.some((pattern) => pattern.routeCode === current)
          ? current
          : nextPatterns[0]?.routeCode || null,
      );
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Timetable plan could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [shiftId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pending) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, pending]);

  const selectedPattern = useMemo(
    () => patterns.find((pattern) => pattern.routeCode === selectedRouteCode) || null,
    [patterns, selectedRouteCode],
  );

  useEffect(() => {
    if (!selectedPattern) {
      setPatternStops([]);
      setCalibration(null);
      return;
    }
    setPatternStops(selectedPattern.stops.map((stop) => ({ ...stop })));
    setDirtyOffsets(new Set());
    setAllowancePercent(selectedPattern.runningAllowancePercent ?? selectedPattern.runningTimeAllowancePercent ?? 10);
    setRecoverySeconds(selectedPattern.recoverySeconds ?? 120);
    setRevisionNote("");
  }, [selectedPattern]);

  useEffect(() => {
    if (!selectedPattern) return;
    let cancelled = false;
    setCalibrationLoading(true);
    void getShiftTimetableCalibration(selectedPattern.routeCode)
      .then((suggestion) => {
        if (!cancelled) setCalibration(suggestion);
      })
      .catch(() => {
        if (!cancelled) setCalibration(null);
      })
      .finally(() => {
        if (!cancelled) setCalibrationLoading(false);
      });
    return () => { cancelled = true; };
  }, [selectedPattern]);

  const applyCalibration = () => {
    if (!calibration?.eligible) return;
    const suggestions = new Map<number, number>(
      calibration.stops.map((stop) => [stop.stopSequence, stop.suggestedArrivalOffsetSeconds] as const),
    );
    setPatternStops((current) => current.map((stop) => {
      const arrival = suggestions.get(stop.stopSequence);
      if (arrival === undefined) return stop;
      return {
        ...stop,
        arrivalOffsetSeconds: arrival,
        departureOffsetSeconds: arrival + Math.max(0, Number(stop.dwellSeconds) || 0),
      };
    }));
    setDirtyOffsets(new Set(calibration.stops.flatMap((stop) => [
      `${stop.stopSequence}:arrival`,
      `${stop.stopSequence}:departure`,
    ])));
    setRevisionNote((current) => current || `Applied median calibration from ${calibration.cleanTripCount} clean trips.`);
    setNotice("Calibration suggestions staged. Review every stop, then publish a new immutable revision.");
  };

  const enabledRouteCount = routes.filter((route) => route.enabled !== false).length;
  const routeRequirementsAvailable = routes.some((route) => typeof route.requiredBuses === "number");
  const requiredBusTotal = typeof plan?.totalRequiredBuses === "number"
    ? plan.totalRequiredBuses
    : typeof plan?.requiredBuses === "number"
      ? plan.requiredBuses
    : routeRequirementsAvailable
      ? routes.filter((route) => route.enabled !== false).reduce((sum, route) => sum + (Number(route.requiredBuses) || 0), 0)
      : null;
  const canEditPlan = plan?.status !== "active" && plan?.status !== "closed";

  const saveDraft = async () => {
    if (!plan || pending || disabled || !canEditPlan) return;
    setPending("save");
    setError(null);
    try {
      const definition: ShiftTimetableDefinition = await updateShiftTimetableDraft(shiftId, {
        version: plan.version,
        leadTimeSeconds,
        routes: routes.map((route) => ({
          routeFamily: route.routeFamily,
          enabled: route.enabled !== false,
          headwaySeconds: route.headwaySeconds,
          outboundHeadwaySeconds: route.outboundHeadwaySeconds,
          inboundHeadwaySeconds: route.inboundHeadwaySeconds,
          recoverySeconds: route.recoverySeconds,
        })),
      });
      setPlan({ ...definition.plan, routes: definition.routes || [] });
      setRoutes((definition.routes || []).map(routeDraft));
      setNotice("Draft saved.");
      onChanged();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Draft could not be saved.");
    } finally {
      setPending(null);
    }
  };

  const publish = async () => {
    if (!plan || pending || disabled || enabledRouteCount === 0 || !canEditPlan) return;
    setPending("publish");
    setError(null);
    try {
      const definition = await publishShiftTimetable(shiftId, plan.version);
      setPlan({ ...definition.plan, routes: definition.routes || [] });
      setRoutes((definition.routes || []).map(routeDraft));
      setNotice("Timetable published. Active service will keep this immutable revision.");
      onChanged();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Timetable could not be published.");
    } finally {
      setPending(null);
    }
  };

  const publishRevision = async () => {
    if (!selectedPattern || pending || disabled) return;
    setPending("revision");
    setError(null);
    try {
      const response = await createShiftTimetablePatternRevision(selectedPattern.routeCode, {
        baseRevision: selectedPattern.revision,
        runningTimeAllowancePercent: allowancePercent,
        recoverySeconds,
        publish: true,
        note: revisionNote.trim() || null,
        stops: patternStops.map((stop) => ({
          stopSequence: stop.stopSequence,
          ...(dirtyOffsets.has(`${stop.stopSequence}:arrival`)
            ? { arrivalOffsetSeconds: stop.arrivalOffsetSeconds }
            : {}),
          ...(dirtyOffsets.has(`${stop.stopSequence}:departure`)
            ? { departureOffsetSeconds: stop.departureOffsetSeconds }
            : {}),
          dwellSeconds: stop.dwellSeconds,
          isTimepoint: stop.isTimepoint,
          endpointAdjustmentSeconds: stop.endpointAdjustmentSeconds,
          requiresReview: stop.requiresReview,
        })),
      });
      setPatterns((current) => [
        response.pattern,
        ...current.filter((pattern) => pattern.routeCode !== response.pattern.routeCode),
      ]);
      setNotice(`Route ${selectedPattern.routeCode} revision ${response.pattern.revision} published.`);
      onChanged();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Pattern revision could not be published.");
    } finally {
      setPending(null);
    }
  };

  return createPortal(
    <div className={`theme-${theme} timetable-modal-backdrop`} role="presentation" onMouseDown={(event) => {
      if (event.currentTarget === event.target && !pending) onClose();
    }}>
      <section className="timetable-plan-editor" role="dialog" aria-modal="true" aria-labelledby="timetable-plan-title">
        <header className="timetable-plan-editor__header">
          <div>
            <p>Lower Mystic timetable</p>
            <h2 id="timetable-plan-title">Plan & pattern revisions</h2>
            <span>Draft service settings and immutable route timing templates.</span>
          </div>
          <button type="button" onClick={onClose} disabled={Boolean(pending)} aria-label="Close timetable editor"><X /></button>
        </header>

        <nav className="timetable-plan-editor__tabs" aria-label="Timetable editor sections">
          <button type="button" className={tab === "service" ? "is-active" : ""} onClick={() => setTab("service")}>
            <FileClock size={15} /> Service plan
          </button>
          <button type="button" className={tab === "patterns" ? "is-active" : ""} onClick={() => setTab("patterns")}>
            <ShieldCheck size={15} /> Pattern revisions
          </button>
        </nav>

        <div className="timetable-plan-editor__body">
          {loading ? (
            <div className="timetable-editor-state"><LoaderCircle className="is-spinning" /><strong>Loading timetable configuration</strong></div>
          ) : error && !plan ? (
            <div className="timetable-editor-state timetable-editor-state--error"><AlertTriangle /><strong>{error}</strong><button type="button" onClick={() => void load()}>Retry</button></div>
          ) : tab === "service" && plan ? (
            <div className="timetable-service-editor">
              <section className="timetable-editor-summary">
                <div><small>Plan state</small><strong>{plan.status}</strong></div>
                <div><small>Version</small><strong>{plan.version}</strong></div>
                <div><small>Enabled families</small><strong>{enabledRouteCount}</strong></div>
                <div><small>Updated</small><strong>{formatLocalDateTime(plan.updatedAt)}</strong></div>
              </section>

              <section className="timetable-required-buses" aria-label="Required bus count">
                <div><p>Scheduled fleet requirement</p><strong>{requiredBusTotal ?? "—"}</strong><span>buses required</span></div>
                <p>{requiredBusTotal == null ? "Requirements will appear after timetable calculation." : "Calculated from enabled directional headways, runtimes, and terminal recovery. Review this before publishing or starting service."}</p>
              </section>

              {!canEditPlan ? (
                <p className="timetable-editor-lock"><ShieldCheck size={15} /> Active and closed plans are immutable. Create changes for the next shift.</p>
              ) : null}

              <label className="timetable-editor-field timetable-editor-field--lead">
                <span>First-departure lead time</span>
                <small>Time between Start Service and the first scheduled departures.</small>
                <div><input type="number" min="1" max="60" value={Math.round(leadTimeSeconds / 60)} disabled={!canEditPlan || disabled} onChange={(event) => setLeadTimeSeconds(Math.max(60, numberFromInput(event.target.value, 5) * 60))} /><span>minutes</span></div>
              </label>

              <div className="timetable-route-configs">
                <header><div><h3>Route families</h3><p>Directional headways can override the family default.</p></div><span>{routes.length} configured</span></header>
                {routes.length === 0 ? <p className="timetable-editor-empty">No supported Lower Mystic route families are configured.</p> : null}
                {routes.map((route, index) => (
                  <article className={`timetable-route-config${route.enabled === false ? " is-disabled" : ""}`} key={route.routeFamily}>
                    <label className="timetable-route-config__enabled">
                      <input type="checkbox" checked={route.enabled !== false} disabled={!canEditPlan || disabled} onChange={(event) => setRoutes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, enabled: event.target.checked } : item))} />
                      <span><strong>Route {route.routeFamily}</strong><small>{route.outboundRouteCode} ↔ {route.inboundRouteCode} · {typeof route.requiredBuses === "number" ? `${route.requiredBuses} buses required` : "requirement pending"}</small></span>
                    </label>
                    <label><span>Default</span><div><input type="number" min="2" max="120" value={Math.round(route.headwaySeconds / 60)} disabled={!canEditPlan || disabled || route.enabled === false} onChange={(event) => setRoutes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, headwaySeconds: numberFromInput(event.target.value, 15) * 60 } : item))} /><small>min</small></div></label>
                    <label><span>{route.outboundRouteCode}</span><div><input type="number" min="2" max="120" placeholder="Default" value={route.outboundHeadwaySeconds ? Math.round(route.outboundHeadwaySeconds / 60) : ""} disabled={!canEditPlan || disabled || route.enabled === false} onChange={(event) => setRoutes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, outboundHeadwaySeconds: event.target.value ? numberFromInput(event.target.value) * 60 : null } : item))} /><small>min</small></div></label>
                    <label><span>{route.inboundRouteCode}</span><div><input type="number" min="2" max="120" placeholder="Default" value={route.inboundHeadwaySeconds ? Math.round(route.inboundHeadwaySeconds / 60) : ""} disabled={!canEditPlan || disabled || route.enabled === false} onChange={(event) => setRoutes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, inboundHeadwaySeconds: event.target.value ? numberFromInput(event.target.value) * 60 : null } : item))} /><small>min</small></div></label>
                    <label><span>Recovery</span><div><input type="number" min="1" max="30" placeholder="Pattern" value={route.recoverySeconds ? Math.round(route.recoverySeconds / 60) : ""} disabled={!canEditPlan || disabled || route.enabled === false} onChange={(event) => setRoutes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, recoverySeconds: event.target.value ? numberFromInput(event.target.value) * 60 : null } : item))} /><small>min</small></div></label>
                  </article>
                ))}
              </div>

              {enabledRouteCount === 0 ? <p className="timetable-editor-validation"><AlertTriangle size={14} /> Enable at least one route family before publishing.</p> : null}
              <footer className="timetable-editor-actions">
                <button type="button" className="timetable-button timetable-button--secondary" disabled={Boolean(pending) || disabled || !canEditPlan} onClick={() => void saveDraft()}><Save size={15} /> {pending === "save" ? "Saving…" : "Save draft"}</button>
                <button type="button" className="timetable-button timetable-button--primary" disabled={Boolean(pending) || disabled || !canEditPlan || enabledRouteCount === 0} onClick={() => void publish()}><ShieldCheck size={15} /> {pending === "publish" ? "Publishing…" : "Publish timetable"}</button>
              </footer>
            </div>
          ) : tab === "patterns" ? (
            <div className="timetable-pattern-editor">
              <aside className="timetable-pattern-list">
                <header><p>Published patterns</p><span>{patterns.length}</span></header>
                {patterns.map((pattern) => (
                  <button type="button" className={selectedRouteCode === pattern.routeCode ? "is-active" : ""} key={pattern.routeCode} onClick={() => setSelectedRouteCode(pattern.routeCode)}>
                    <span><strong>{pattern.routeCode}</strong><small>{pattern.origin || "Origin"} → {pattern.destination || "Destination"}</small></span>
                    <span><small>Rev {pattern.revision}</small><ChevronRight size={14} /></span>
                  </button>
                ))}
              </aside>
              <div className="timetable-pattern-detail">
                {!selectedPattern ? <p className="timetable-editor-empty">No supported route patterns are available.</p> : (
                  <>
                    <header className="timetable-pattern-detail__title">
                      <div><p>Route {selectedPattern.routeCode} · revision {selectedPattern.revision}</p><h3>{selectedPattern.origin || "Origin"} → {selectedPattern.destination || "Destination"}</h3><span>Published runtime {formatDurationSeconds(selectedPattern.publishedRuntimeSeconds)} · source {formatDurationSeconds(selectedPattern.sourceRuntimeSeconds)}</span></div>
                      <span className="timetable-badge">{selectedPattern.status || "published"}</span>
                    </header>
                    <PatternAudit pattern={selectedPattern} />
                    <section className={`timetable-calibration${calibration?.eligible ? " is-eligible" : ""}`}>
                      <div>
                        <p>Observed trip calibration</p>
                        <strong>
                          {calibrationLoading
                            ? "Checking completed trips…"
                            : calibration?.eligible
                              ? `${calibration.cleanTripCount} clean trips available`
                              : `${calibration?.cleanTripCount || 0} of ${calibration?.minimumTrips || 5} clean trips`}
                        </strong>
                        <span>Median per-stop suggestions never alter a published or active pattern automatically.</span>
                      </div>
                      <button type="button" className="timetable-button timetable-button--secondary" disabled={disabled || calibrationLoading || !calibration?.eligible} onClick={applyCalibration}>
                        Apply suggestions
                      </button>
                    </section>
                    <section className="timetable-pattern-controls">
                      <label><span>Running allowance</span><div><input type="number" min="0" max="50" value={allowancePercent} onChange={(event) => setAllowancePercent(numberFromInput(event.target.value, 10))} disabled={disabled} /><small>%</small></div></label>
                      <label><span>Terminal recovery</span><div><input type="number" min="1" max="30" value={Math.round(recoverySeconds / 60)} onChange={(event) => setRecoverySeconds(numberFromInput(event.target.value, 2) * 60)} disabled={disabled} /><small>min</small></div></label>
                      <label className="timetable-pattern-controls__note"><span>Revision note</span><input type="text" maxLength={300} value={revisionNote} onChange={(event) => setRevisionNote(event.target.value)} placeholder="What changed?" disabled={disabled} /></label>
                    </section>
                    <div className="timetable-pattern-stops" role="table" aria-label={`Route ${selectedPattern.routeCode} stop timing`}>
                      <div className="timetable-pattern-stops__head" role="row"><span>#</span><span>Stop</span><span>Arrival</span><span>Dwell</span><span>Departure</span><span>Endpoint</span><span>Timepoint</span></div>
                      {patternStops.map((stop, index) => (
                        <div className="timetable-pattern-stops__row" role="row" key={`${stop.stopSequence}-${stop.stopName}`}>
                          <span>{stop.stopSequence}</span>
                          <strong>{stop.stopName}{stop.endpointAdjustmentSeconds ? <small>Endpoint +{stop.endpointAdjustmentSeconds}s</small> : null}</strong>
                          <label><span className="sr-only">Arrival offset for {stop.stopName}</span><input type="number" min="0" value={secondsInput(stop.arrivalOffsetSeconds)} disabled={disabled} onChange={(event) => { setDirtyOffsets((current) => new Set(current).add(`${stop.stopSequence}:arrival`)); setPatternStops((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, arrivalOffsetSeconds: numberFromInput(event.target.value) } : item)); }} /></label>
                          <label><span className="sr-only">Dwell for {stop.stopName}</span><input type="number" min="0" max="600" value={secondsInput(stop.dwellSeconds)} disabled={disabled} onChange={(event) => setPatternStops((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, dwellSeconds: numberFromInput(event.target.value) } : item))} /></label>
                          <label><span className="sr-only">Departure offset for {stop.stopName}</span><input type="number" min="0" value={secondsInput(stop.departureOffsetSeconds)} disabled={disabled} onChange={(event) => { setDirtyOffsets((current) => new Set(current).add(`${stop.stopSequence}:departure`)); setPatternStops((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, departureOffsetSeconds: numberFromInput(event.target.value) } : item)); }} /></label>
                          <label><span className="sr-only">Endpoint correction for {stop.stopName}</span><input type="number" min="0" max="600" value={secondsInput(stop.endpointAdjustmentSeconds)} disabled={disabled} onChange={(event) => setPatternStops((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, endpointAdjustmentSeconds: numberFromInput(event.target.value), requiresReview: false } : item))} /></label>
                          <label className="timetable-pattern-stops__timepoint"><input type="checkbox" checked={stop.isTimepoint} disabled={disabled} onChange={(event) => setPatternStops((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, isTimepoint: event.target.checked } : item))} /><span>{stop.isTimepoint ? "Official" : "Internal"}</span></label>
                        </div>
                      ))}
                    </div>
                    <footer className="timetable-editor-actions"><button type="button" className="timetable-button timetable-button--primary" disabled={Boolean(pending) || disabled || patternStops.length < 2} onClick={() => void publishRevision()}><ShieldCheck size={15} /> {pending === "revision" ? "Publishing…" : "Publish new revision"}</button></footer>
                  </>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {error && plan ? <p className="timetable-editor-message timetable-editor-message--error" role="alert">{error}</p> : null}
        {notice ? <p className="timetable-editor-message" role="status">{notice}</p> : null}
      </section>
    </div>,
    document.body,
  );
}
