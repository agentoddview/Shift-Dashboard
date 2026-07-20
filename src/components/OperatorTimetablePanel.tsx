import { AlertTriangle, CalendarClock, CheckCircle2, Clock3, LoaderCircle, Route } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAccountTimeZone } from "../TimezoneContext";
import {
  getCurrentOperatorTimetable,
  ShiftApiError,
  type ShiftOperatorTimetable,
} from "../shifts";
import {
  formatDeviation,
  formatDurationSeconds,
  formatLocalDateTime,
  formatLocalTime,
  formatTimetableProgressSource,
  normalizeTimingState,
  routeProgressTimingLabel,
  tripStatusLabel,
} from "../utils/timetable";
import { formatTimeInZone } from "../timezone";

type OperatorTimetablePanelProps = {
  theme: "dark" | "light";
};

function countdownUntil(value: string | null | undefined, now: number) {
  if (!value) return "Not scheduled";
  const seconds = Math.round((Date.parse(value) - now) / 1000);
  if (!Number.isFinite(seconds)) return "Not scheduled";
  if (seconds <= 0) return seconds > -60 ? "Due now" : `${formatDurationSeconds(Math.abs(seconds))} ago`;
  return `In ${formatDurationSeconds(seconds)}`;
}

export default function OperatorTimetablePanel({ theme }: OperatorTimetablePanelProps) {
  const { timeZone, label: timeZoneLabel, abbreviation } = useAccountTimeZone();
  const [data, setData] = useState<ShiftOperatorTimetable | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clock, setClock] = useState(Date.now());

  const load = useCallback(async () => {
    try {
      const next = await getCurrentOperatorTimetable();
      setData(next);
      setError(null);
    } catch (nextError) {
      if (nextError instanceof ShiftApiError && nextError.status === 404) {
        setData(null);
        setError(null);
      } else {
        setError(nextError instanceof Error ? nextError.message : "Your timetable could not be loaded.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const poll = window.setInterval(() => void load(), 5_000);
    const tick = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [load]);

  const current = data?.operator || null;
  const timingState = normalizeTimingState(current?.timingState);
  const timingSummary = routeProgressTimingLabel(current?.timingState, current?.deviationSeconds, current?.status);
  const progressSource = formatTimetableProgressSource(current?.progressSource, current?.progressObservedAt);
  const currentRouteStop = current?.currentStop || current?.confirmedStopCode || null;
  const recoveryEndsAt = current?.recoveryActive === true
    ? current.recoveryEndsAt || current.recoveryUntil
    : null;
  const recoverySeconds = recoveryEndsAt
    ? Math.max(0, Math.round((Date.parse(recoveryEndsAt) - clock) / 1000))
    : 0;
  const holdUntil = current?.holdUntil || null;
  const holdTargetsCurrentStop = Boolean(
    holdUntil && current?.holdAtStop && currentRouteStop &&
    current.holdAtStop.trim().toLocaleLowerCase() === currentRouteStop.trim().toLocaleLowerCase(),
  ) || Boolean(
    holdUntil && typeof current?.holdStopSequence === "number" &&
    typeof current?.currentStopSequence === "number" &&
    current.holdStopSequence === current.currentStopSequence,
  );
  const holdSeconds = holdTargetsCurrentStop && holdUntil
    ? Math.max(0, Math.round((Date.parse(holdUntil) - clock) / 1000))
    : 0;
  const history = useMemo(() => (data?.history || []).slice(0, 12), [data?.history]);
  const surface = theme === "light"
    ? "border-black/10 bg-white/80 text-ink"
    : "border-white/10 bg-white/[0.045] text-white";
  const subSurface = theme === "light" ? "border-black/10 bg-white" : "border-white/10 bg-black/20";
  const muted = theme === "light" ? "text-ink/60" : "text-white/60";

  return (
    <section className={`mx-auto mt-6 w-full max-w-5xl overflow-hidden rounded-[18px] border text-left shadow-[0_16px_46px_rgba(0,0,0,0.14)] ${surface}`} aria-label="Bus Operator timetable">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-current/10 px-5 py-4 sm:px-6">
        <div>
          <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-action-dark">Lower Mystic service</p>
          <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em]">My timetable</h2>
          <p className={`mt-1 text-sm ${muted}`}>Times shown in {timeZoneLabel} · {abbreviation}.</p>
        </div>
        <div className={`rounded-xl border px-4 py-2 text-right ${subSurface}`}>
          <small className={`block text-[10px] uppercase tracking-[0.1em] ${muted}`}>Service clock</small>
          <strong className="tabular-nums">{formatTimeInZone(clock, timeZone, true)}</strong>
          <span className={`ml-2 text-xs capitalize ${muted}`}>{data?.serviceState || "waiting"}</span>
        </div>
      </header>

      {loading ? (
        <div className="grid min-h-44 place-items-center px-6 py-10 text-center"><div><LoaderCircle className="mx-auto animate-spin text-action-dark" /><strong className="mt-3 block">Loading your schedule</strong></div></div>
      ) : error ? (
        <div className="flex min-h-36 flex-col items-center justify-center gap-3 px-6 py-8 text-center" role="alert"><AlertTriangle className="text-amber-400" /><strong>{error}</strong><button type="button" className="rounded-full border border-action px-4 py-2 text-sm text-action-dark outline-none transition hover:bg-action hover:text-white focus-visible:ring-2 focus-visible:ring-action-focus" onClick={() => void load()}>Try again</button></div>
      ) : !current ? (
        <div className="grid min-h-44 place-items-center px-6 py-10 text-center"><div><CalendarClock className="mx-auto text-action-dark" /><strong className="mt-3 block">Waiting for a scheduled block</strong><p className={`mt-1 text-sm ${muted}`}>Your dispatcher will assign a trip here when service is ready.</p></div></div>
      ) : (
        <div className="grid gap-4 p-4 sm:p-6">
          <section className={`grid gap-5 rounded-2xl border p-5 lg:grid-cols-[1.25fr_.75fr] ${subSurface}`}>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-[#FFC72C] px-3 py-1 text-sm font-bold text-black">{current.routeCode || "N/A"}</span>
                <span className={`text-xs font-semibold uppercase tracking-[0.08em] ${muted}`}>{current.direction || "Service"}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold timetable-timing--${timingState}`}>{timingSummary}</span>
              </div>
              <h3 className="mt-4 text-2xl font-semibold tracking-[-0.025em]">{current.origin || "Origin"} <span className={muted}>→</span> {current.destination || "Destination"}</h3>
              <p className={`mt-2 text-sm ${muted}`}>Block {current.blockPublicId || current.blockId || "N/A"} · Run {current.tripPublicId || current.tripId || "N/A"}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-current/10 p-3"><small className={`block text-[10px] uppercase tracking-[0.08em] ${muted}`}>Trip departure</small><strong className="mt-1 block text-xl tabular-nums">{formatLocalTime(current.scheduledDepartureAt)}</strong><span className={`text-xs ${muted}`}>{countdownUntil(current.scheduledDepartureAt, clock)}</span></div>
              <div className="rounded-xl border border-current/10 p-3"><small className={`block text-[10px] uppercase tracking-[0.08em] ${muted}`}>Route timing</small><strong className="mt-1 block text-xl tabular-nums">{formatDeviation(current.deviationSeconds)}</strong><span className={`text-xs ${muted}`}>{timingSummary}</span></div>
            </div>
          </section>

          {(holdSeconds > 0 || recoverySeconds > 0) ? (
            <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${holdSeconds > 0 ? "border-amber-400/30 bg-amber-400/10" : "border-sky-400/30 bg-sky-400/10"}`}>
              <Clock3 className={holdSeconds > 0 ? "text-amber-400" : "text-sky-400"} size={20} />
              <div><strong>{holdSeconds > 0 ? `HOLD at ${current?.holdAtStop || currentRouteStop} · ${formatDurationSeconds(holdSeconds)}` : `Terminal recovery · ${formatDurationSeconds(recoverySeconds)}`}</strong><p className={`mt-0.5 text-sm ${muted}`}>{holdSeconds > 0 ? `Depart at ${formatLocalTime(holdUntil)} when operating conditions allow. This instruction applies only at the named stop.` : "Prepare for the following trip. This cue does not control your bus."}</p></div>
            </div>
          ) : null}

          <section className="grid gap-3 sm:grid-cols-3">
            <div className={`rounded-xl border p-4 ${subSurface}`}><small className={`uppercase tracking-[0.08em] ${muted}`}>Current stop</small><strong className="mt-2 block">{currentRouteStop || "Not reported"}</strong><span className={`text-xs ${muted}`}>{progressSource}</span></div>
            <div className={`rounded-xl border p-4 ${subSurface}`}><small className={`uppercase tracking-[0.08em] ${muted}`}>Next stop</small><strong className="mt-2 block">{current.nextStop || "Not reported"}</strong><span className={`text-xs ${muted}`}>Scheduled {formatLocalTime(current.nextStopScheduledAt)}</span></div>
            <div className={`rounded-xl border p-4 ${subSurface}`}><small className={`uppercase tracking-[0.08em] ${muted}`}>Next timepoint</small><strong className="mt-2 block">{current.nextTimepoint || "Not reported"}</strong><span className={`text-xs ${muted}`}>Due {formatLocalTime(current.nextTimepointScheduledAt || current.scheduledAt)}{current.etaAt ? ` · ETA ${formatLocalTime(current.etaAt)}` : ""}</span></div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className={`rounded-xl border p-4 ${subSurface}`}><small className={`uppercase tracking-[0.08em] ${muted}`}>Timepoint ETA</small><strong className="mt-2 block tabular-nums">{formatLocalTime(current.etaAt)}</strong><span className={`text-xs ${muted}`}>Estimate, separate from observed route progress</span></div>
            <div className={`rounded-xl border p-4 ${subSurface}`}><small className={`uppercase tracking-[0.08em] ${muted}`}>Following trip</small><strong className="mt-2 block">{current.followingTrip?.routeCode ? `Route ${current.followingTrip.routeCode}` : "Not assigned"}</strong><span className={`text-xs ${muted}`}>{formatLocalTime(current.followingTrip?.scheduledDepartureAt)}</span></div>
          </section>

          <section>
            <div className="mb-3 flex items-end justify-between"><div><p className="m-0 text-[10px] font-semibold uppercase tracking-[0.1em] text-action-dark">This shift</p><h3 className="mt-1 text-base font-semibold">Completed trip history</h3></div><span className={`text-xs ${muted}`}>{history.length} trips</span></div>
            {history.length ? <div className="grid gap-2">{history.map((trip) => (
              <article className={`grid items-center gap-3 rounded-xl border p-3 sm:grid-cols-[auto_1fr_auto_auto] ${subSurface}`} key={trip.id}>
                <span className="grid h-9 min-w-14 place-items-center rounded-lg bg-[#FFC72C] px-2 font-bold text-black">{trip.routeCode}</span>
                <span><strong className="block">{trip.origin || "Origin"} → {trip.destination || "Destination"}</strong><small className={muted}>{formatLocalDateTime(trip.actualArrivalAt || trip.scheduledArrivalAt)}</small></span>
                <span className={`text-sm font-semibold timetable-timing--${normalizeTimingState(trip.timingState)}`}>{formatDeviation(trip.deviationSeconds)}</span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold"><CheckCircle2 size={14} className={trip.status === "completed" ? "text-emerald-400" : "text-amber-400"} />{tripStatusLabel(trip.status)}</span>
              </article>
            ))}</div> : <div className={`rounded-xl border p-6 text-center ${subSurface}`}><Route className={`mx-auto ${muted}`} /><p className={`mt-2 text-sm ${muted}`}>Completed, missed, or incomplete trips will appear here for this shift.</p></div>}
          </section>
        </div>
      )}
    </section>
  );
}
