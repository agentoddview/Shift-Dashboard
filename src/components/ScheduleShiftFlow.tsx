import { useMemo, useState, type ReactNode } from "react";
import {
  scheduleGames as defaultScheduleGames,
  type ScheduleGame,
} from "../data/schedule";
import type { ShiftPayload } from "../shifts";
import {
  DEFAULT_TIME_ZONE,
  EASTERN_TIME_ZONE,
  formatDateTimeInZone,
  getTimeZoneContextLabel,
  getTimeZoneLabel as getSharedTimeZoneLabel,
  resolveZonedDateTime,
} from "../timezone";
import { SFSymbol } from "./SFSymbol";
import { TimeZonePicker } from "./TimeZonePicker";

export type ScheduleSubmitMode = "schedule" | "vote";

type ScheduleShiftFlowProps = {
  games?: ScheduleGame[];
  theme: "dark" | "light";
  hostName?: string;
  hostAvatarUrl?: string | null;
  onCancel: () => void;
  onSubmitShift: (payload: ShiftPayload, mode: ScheduleSubmitMode) => Promise<void>;
  onSubmitSuccess: (mode: ScheduleSubmitMode) => void | Promise<void>;
};

type Game = ScheduleGame;
type GameId = string;
type IconName = Parameters<typeof SFSymbol>[0]["name"];
type StepId = (typeof scheduleSteps)[number]["id"];
type DiscordPreviewMode = "image" | "embed";

const scheduleSteps = [
  { id: "game", label: "Game", title: "Select Game", icon: "map.pin" },
  { id: "routes", label: "Routes", title: "Select Routes", icon: "route" },
  { id: "time", label: "Time", title: "Set Time", icon: "calendar" },
  { id: "notes", label: "Notes", title: "Add Notes", icon: "note.text" },
  { id: "preview", label: "Preview", title: "Preview Shift", icon: "checkmark" },
] as const;

const validationMessages: Record<Exclude<StepId, "notes" | "preview">, string> = {
  game: "Select a game to continue.",
  routes: "Select at least one route to continue.",
  time: "Select a date, time, and timezone to continue.",
};

const inputClassName =
  "min-h-11 w-full rounded-lg border border-white/10 bg-white/[0.04] px-4 text-[17px] text-white outline-none transition duration-200 placeholder:text-white/34 hover:border-white/18 focus:border-action focus:ring-2 focus:ring-action/25";

const mbtaLogoSrc = "/assets/mbta-t-logo.svg";
const routePillBaseClassName =
  "announcement-no-text-shadow inline-flex items-center rounded-full bg-[#FFC72C] font-semibold text-black shadow-[0_6px_14px_rgba(0,0,0,0.24)] ring-1 ring-black/10";

function routePillClassName(size: "xs" | "sm" | "md" = "sm", extraClassName = "") {
  const sizeClassName =
    size === "xs" ? "px-2.5 py-1 text-xs" : size === "md" ? "px-4 py-1.5 text-sm" : "px-3 py-1 text-sm";

  return [routePillBaseClassName, sizeClassName, extraClassName].filter(Boolean).join(" ");
}

function RoutePillLabel({
  route,
  size = "sm",
  className = "",
}: {
  route: string;
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  return <span className={routePillClassName(size, className)}>{route}</span>;
}

function isMbtaGame(game: Game) {
  return game.id.startsWith("mbta-");
}

function getDateDisplayParts(value: string) {
  if (!value) {
    return {
      weekday: "Not selected",
      date: "Choose a date",
    };
  }

  const dateValue = new Date(`${value}T00:00:00`);

  return {
    weekday: new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(dateValue),
    date: new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(dateValue),
  };
}

function getSlotCount(routes: string[]) {
  return routes.length;
}

function getTimezoneLabel(value: string) {
  return value ? getSharedTimeZoneLabel(value) : "Not selected";
}

function getScheduledDate(date: string, time: string, timezone: string) {
  return resolveZonedDateTime(date, time, timezone).date;
}

function formatRelativeTime(dateValue: Date) {
  const diffMs = dateValue.getTime() - Date.now();
  const absMs = Math.abs(diffMs);
  const relativeFormatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

  if (absMs < 45_000) {
    return "now";
  }

  const units = [
    { unit: "year", ms: 365 * 24 * 60 * 60 * 1000 },
    { unit: "month", ms: 30 * 24 * 60 * 60 * 1000 },
    { unit: "week", ms: 7 * 24 * 60 * 60 * 1000 },
    { unit: "day", ms: 24 * 60 * 60 * 1000 },
    { unit: "hour", ms: 60 * 60 * 1000 },
    { unit: "minute", ms: 60 * 1000 },
  ] as const;

  const matchingUnit = units.find((unit) => absMs >= unit.ms) ?? units[units.length - 1];
  return relativeFormatter.format(Math.round(diffMs / matchingUnit.ms), matchingUnit.unit);
}

function getTimeSummary(date: string, time: string, timezone: string, displayTimezone = timezone) {
  const scheduledDate = getScheduledDate(date, time, timezone);

  if (!scheduledDate) {
    return null;
  }

  return {
    timeLabel: new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: displayTimezone,
    }).format(scheduledDate),
    timezoneLabel: getTimeZoneContextLabel(displayTimezone, scheduledDate),
    relativeLabel: formatRelativeTime(scheduledDate),
    scheduledDate,
  };
}

function getGeneratedTimestamp() {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
}

function StepIcon({ icon }: { icon: IconName }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-action/14 text-action-dark">
      <SFSymbol name={icon} className="h-5 w-5" />
    </span>
  );
}

function StepHeader({
  icon,
  label,
  title,
  children,
}: {
  icon: IconName;
  label: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <StepIcon icon={icon} />
      <div>
        <p className="text-xs font-semibold uppercase tracking-normal text-action-dark">{label}</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-normal text-white sm:text-3xl">{title}</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-white/62 sm:text-[17px] sm:leading-7">{children}</p>
      </div>
    </div>
  );
}

function StepIndicator({
  currentStep,
  completedSteps,
  canVisitStep,
  onStepSelect,
}: {
  currentStep: StepId;
  completedSteps: Set<StepId>;
  canVisitStep: (stepIndex: number) => boolean;
  onStepSelect: (stepIndex: number) => void;
}) {
  const currentIndex = scheduleSteps.findIndex((step) => step.id === currentStep);

  return (
    <div className="rounded-lg border border-white/10 bg-black/36 p-3 backdrop-blur-xl">
      <ol className="grid gap-2 md:grid-cols-5" aria-label="Schedule progress">
        {scheduleSteps.map((step, index) => {
          const isActive = index === currentIndex;
          const isComplete = completedSteps.has(step.id);
          const isReachable = canVisitStep(index);

          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onStepSelect(index)}
                disabled={!isReachable}
                className={[
                  "group flex min-h-14 w-full items-center gap-3 rounded-lg border px-3 text-left outline-none transition duration-200 focus-visible:ring-2 focus-visible:ring-action-focus",
                  isActive
                    ? "border-action bg-action/14 text-white"
                    : isComplete
                      ? "border-white/14 bg-white/[0.06] text-white hover:border-white/24 hover:bg-white/[0.08]"
                      : "border-white/8 bg-white/[0.03] text-white/48",
                  isReachable ? "active:scale-[0.99]" : "cursor-not-allowed opacity-55",
                ].join(" ")}
              >
                <span
                  className={[
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition duration-200",
                    isActive || isComplete
                      ? "border-action bg-action text-white"
                      : "border-white/12 bg-white/[0.04] text-white/42",
                  ].join(" ")}
                >
                  {isComplete && !isActive ? (
                    <SFSymbol name="checkmark" className="h-4 w-4" />
                  ) : (
                    <SFSymbol name={step.icon} className="h-4 w-4" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold uppercase tracking-normal text-white/44">Step {index + 1}</span>
                  <span className="block truncate text-sm font-semibold">{step.label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function GameSelectionStep({
  games,
  selectedGameId,
  onSelectGame,
}: {
  games: Game[];
  selectedGameId: GameId | null;
  onSelectGame: (game: Game) => void;
}) {
  return (
    <div className="space-y-6">
      <StepHeader icon="map.pin" label="Supervisor Tools" title="Select a game">
        Choose the game that will host this private server shift. Route choices update from this selection.
      </StepHeader>

      <div className="grid gap-3 lg:grid-cols-3">
        {games.map((game) => {
          const selected = game.id === selectedGameId;
          const showMbtaLogo = isMbtaGame(game);

          return (
            <button
              key={game.id}
              type="button"
              onClick={() => onSelectGame(game)}
              className={[
                "group schedule-select-motion relative min-h-64 overflow-hidden rounded-lg border text-left outline-none transition duration-200 active:scale-[0.985] focus-visible:ring-2 focus-visible:ring-action-focus",
                selected
                  ? "border-action bg-action/14 text-white"
                  : "border-white/10 bg-white/[0.04] text-white hover:border-white/22",
              ].join(" ")}
              aria-pressed={selected}
            >
              <img
                src={game.imageSrc}
                alt=""
                className="absolute inset-0 h-full w-full object-cover opacity-70 transition duration-300 group-hover:scale-[1.025] group-hover:opacity-80"
                loading="lazy"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/58 to-black/18" />
              <span className="absolute inset-0 bg-black/12" />

              <span className="relative flex min-h-64 flex-col justify-between p-4">
                <span className="flex items-start justify-between gap-3">
                  {showMbtaLogo ? <MbtaLogoBadge compact /> : <span aria-hidden="true" />}
                  <span
                    className={[
                      "rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-normal transition duration-200",
                      selected ? "bg-action text-white" : "bg-black/48 text-white ring-1 ring-white/12 backdrop-blur-md",
                    ].join(" ")}
                  >
                    {selected ? "Selected" : `${game.routes.length} routes`}
                  </span>
                </span>

                <span className="block h-40">
                  <span className="block text-[17px] font-semibold leading-6 text-white">{game.name}</span>
                  <span className="mt-2 block max-w-72 text-sm leading-6 text-white/76">{game.description}</span>
                  <span className="mt-4 flex flex-wrap gap-2">
                    {game.routes.map((route) => (
                      <RoutePillLabel
                        key={route}
                        route={route}
                        size="xs"
                        className={selected ? "ring-2 ring-white/70" : "opacity-92"}
                      />
                    ))}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RouteChip({
  route,
  selected,
  onToggle,
}: {
  route: string;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={[
        "schedule-select-motion inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold outline-none transition duration-200 active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus",
        selected
          ? "border-[#FFC72C] bg-[#FFC72C] text-black shadow-[0_8px_18px_rgba(0,0,0,0.28)] ring-2 ring-white/70"
          : "border-[#FFC72C]/72 bg-[#FFC72C] text-black shadow-[0_6px_14px_rgba(0,0,0,0.22)] hover:border-[#FFC72C] hover:brightness-105",
      ].join(" ")}
      aria-pressed={selected}
    >
      {selected ? <SFSymbol name="checkmark" className="h-4 w-4" /> : null}
      {route}
    </button>
  );
}

function RouteSelectionStep({
  selectedGame,
  selectedRoutes,
  onToggleRoute,
}: {
  selectedGame: Game;
  selectedRoutes: string[];
  onToggleRoute: (route: string) => void;
}) {
  return (
    <div className="space-y-6">
      <StepHeader icon="route" label={selectedGame.name} title="Select routes">
        Select one or more routes to include in the shift. These routes will be shown in the final preview.
      </StepHeader>

      <div className="rounded-lg border border-white/10 bg-white/[0.035] p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-white/82">Available routes</p>
          <p className="text-sm text-white/48">
            {selectedRoutes.length} selected
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {selectedGame.routes.map((route) => (
            <RouteChip
              key={route}
              route={route}
              selected={selectedRoutes.includes(route)}
              onToggle={() => onToggleRoute(route)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ScheduleField({
  icon,
  label,
  children,
}: {
  icon: IconName;
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block rounded-lg border border-white/10 bg-white/[0.035] p-4 transition duration-200 focus-within:border-action/60 focus-within:bg-white/[0.05]">
      <span className="mb-3 flex items-center gap-2 text-sm font-semibold text-white/82">
        <SFSymbol name={icon} className="h-4 w-4 text-action-dark" />
        {label}
      </span>
      {children}
    </label>
  );
}

function DateTimeStep({
  date,
  time,
  timezone,
  onDateChange,
  onTimeChange,
  onTimezoneChange,
}: {
  date: string;
  time: string;
  timezone: string;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  onTimezoneChange: (value: string) => void;
}) {
  const timeSummary = getTimeSummary(date, time, timezone);
  const timeResolution = date && time && timezone ? resolveZonedDateTime(date, time, timezone) : null;

  return (
    <div className="space-y-6">
      <StepHeader icon="calendar" label="Shift Timing" title="Set date, time, and timezone">
        Pick the exact schedule window. Timezone is explicit so attendance expectations are clear.
      </StepHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <ScheduleField icon="calendar" label="Day">
          <input
            className={inputClassName}
            type="date"
            value={date}
            onInput={(event) => onDateChange(event.currentTarget.value)}
            onChange={(event) => onDateChange(event.target.value)}
          />
        </ScheduleField>
        <ScheduleField icon="clock" label="Time">
          <input
            className={inputClassName}
            type="time"
            value={time}
            onInput={(event) => onTimeChange(event.currentTarget.value)}
            onChange={(event) => onTimeChange(event.target.value)}
          />
        </ScheduleField>
        <ScheduleField icon="globe" label="Timezone">
          <TimeZonePicker
            value={timezone}
            onChange={onTimezoneChange}
            theme="dark"
            variant="schedule"
            ariaLabel="Shift scheduling timezone"
            referenceDate={timeSummary?.scheduledDate ?? null}
          />
        </ScheduleField>
      </div>

      {timeResolution?.message ? (
        <div
          className={`rounded-lg border p-4 text-sm leading-6 ${timeResolution.status === "nonexistent" || timeResolution.status === "invalid" ? "border-red-400/30 bg-red-400/10 text-red-100" : "border-amber-300/30 bg-amber-300/10 text-amber-50"}`}
          role={timeResolution.status === "ambiguous" ? "status" : "alert"}
        >
          {timeResolution.message}
        </div>
      ) : null}

      {timeSummary ? (
        <div className="rounded-lg border border-action/24 bg-action/10 p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action text-white">
              <SFSymbol name="clock" className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-white">
                {timeSummary.timeLabel} {timeSummary.timezoneLabel}
              </p>
              <p className="mt-1 text-sm leading-6 text-white/62">This shift is {timeSummary.relativeLabel}.</p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NotesStep({ notes, onNotesChange }: { notes: string; onNotesChange: (value: string) => void }) {
  return (
    <div className="space-y-6">
      <StepHeader icon="note.text" label="Shift Context" title="Add optional notes">
        Add details operators, dispatchers, or supervisors should know before the shift begins.
      </StepHeader>

      <label className="block rounded-lg border border-white/10 bg-white/[0.035] p-4 transition duration-200 focus-within:border-action/60 focus-within:bg-white/[0.05]">
        <span className="mb-3 block text-sm font-semibold text-white/82">Notes</span>
        <textarea
          className={`${inputClassName} min-h-40 resize-y py-3 leading-7`}
          value={notes}
          onInput={(event) => onNotesChange(event.currentTarget.value)}
          onChange={(event) => onNotesChange(event.target.value)}
          placeholder="Add details for operators, dispatchers, or supervisors..."
        />
        <span className="mt-3 block text-sm text-white/44">Optional. You can continue without adding notes.</span>
      </label>
    </div>
  );
}

function PreviewItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.035] p-4">
      <p className="text-xs font-semibold uppercase tracking-normal text-white/42">{label}</p>
      <div className="mt-2 text-[17px] font-semibold leading-7 text-white">{children}</div>
    </div>
  );
}

function InfoCallout({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-action/30 bg-black/90 p-4 text-sm leading-6 text-white/74 shadow-none">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-action text-white">
          <SFSymbol name="info.circle" className="h-4 w-4" />
        </span>
        <div>
          <p className="font-semibold text-white">Minimum attendance</p>
          <p className="mt-1">{children}</p>
        </div>
      </div>
    </div>
  );
}

function DiscordField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-normal text-white/38">{label}</p>
      <div className="mt-1 text-sm leading-6 text-white/86">{children}</div>
    </div>
  );
}

function HostIdentity({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl?: string | null;
  size?: "sm" | "md";
}) {
  const initials = name.trim().slice(0, 1).toUpperCase() || "H";
  const avatarSize = size === "sm" ? "h-8 w-8" : "h-11 w-11";
  const nameSize = size === "sm" ? "text-sm" : "text-lg";

  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        className={[
          "announcement-avatar-shadow flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/14 bg-action/18 text-sm font-semibold text-white",
          avatarSize,
        ].join(" ")}
      >
        {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : initials}
      </span>
      <span className={["min-w-0 truncate font-semibold text-white", nameSize].join(" ")}>{name}</span>
    </div>
  );
}

function MbtaLogoBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={[
        "announcement-avatar-shadow flex shrink-0 items-center justify-center rounded-full border border-white/20 bg-white",
        compact ? "h-8 w-8" : "h-11 w-11",
      ].join(" ")}
      aria-hidden="true"
    >
      <img src={mbtaLogoSrc} alt="" className={compact ? "h-7 w-7" : "h-10 w-10"} />
    </span>
  );
}

function AnnouncementLocationName({ game, className }: { game: Game; className: string }) {
  return (
    <p className={["flex min-w-0 items-center gap-2", className].join(" ")}>
      {isMbtaGame(game) ? <img src={mbtaLogoSrc} alt="" className="h-5 w-5 shrink-0" aria-hidden="true" /> : null}
      <span>{game.name}</span>
    </p>
  );
}

function DateDisplay({
  value,
  large = false,
  instant,
  timeZone,
}: {
  value: string;
  large?: boolean;
  instant?: Date | null;
  timeZone?: string;
}) {
  const dateParts = instant && timeZone
    ? {
        weekday: formatDateTimeInZone(instant, timeZone, {
          weekday: "long",
          month: undefined,
          day: undefined,
          hour: undefined,
          minute: undefined,
        }),
        date: formatDateTimeInZone(instant, timeZone, {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: undefined,
          minute: undefined,
        }),
      }
    : getDateDisplayParts(value);

  return (
    <span className="block">
      <span className={["block font-semibold text-white", large ? "text-2xl leading-none" : "text-[17px]"].join(" ")}>
        {dateParts.weekday}
      </span>
      <span className={["mt-2 block font-semibold text-white/76", large ? "text-sm" : "text-sm"].join(" ")}>
        {dateParts.date}
      </span>
    </span>
  );
}

function SlotSummary({ selectedRoutes }: { selectedRoutes: string[] }) {
  const slotCount = getSlotCount(selectedRoutes);
  const routeLabel = slotCount === 1 ? "route" : "routes";

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {[
        { label: "Supervisor Slots", value: slotCount },
        { label: "Transit Police Slots", value: slotCount },
      ].map((slot) => (
        <div key={slot.label} className="rounded-lg border border-white/10 bg-black/24 p-3">
          <p className="text-xs font-semibold uppercase tracking-normal text-white/70">{slot.label}</p>
          <p className="mt-1 text-2xl font-semibold leading-none text-white">{slot.value}</p>
          <p className="mt-2 text-xs leading-5 text-white/68">
            One slot for each selected route. {slotCount} {routeLabel} covered.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {selectedRoutes.length > 0 ? (
              selectedRoutes.map((route) => (
                <RoutePillLabel key={`${slot.label}-${route}`} route={route} size="xs" />
              ))
            ) : (
              <span className="text-xs text-white/42">No routes selected.</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function DiscordPreviewToggle({
  mode,
  onModeChange,
}: {
  mode: DiscordPreviewMode;
  onModeChange: (mode: DiscordPreviewMode) => void;
}) {
  return (
    <div className="grid grid-cols-2 rounded-full border border-white/10 bg-white/[0.04] p-1">
      {[
        { id: "image", label: "Image Preview" },
        { id: "embed", label: "Embed Preview" },
      ].map((option) => {
        const selected = option.id === mode;

        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onModeChange(option.id as DiscordPreviewMode)}
            className={[
              "min-h-10 rounded-full px-4 text-sm font-semibold outline-none transition duration-200 active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus",
              selected ? "bg-action text-white" : "text-white/58 hover:bg-white/8 hover:text-white",
            ].join(" ")}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function DiscordEmbedPreview({
  selectedGame,
  selectedRoutes,
  date,
  time,
  timezone,
  notes,
  hostName,
  hostAvatarUrl,
}: {
  selectedGame: Game;
  selectedRoutes: string[];
  date: string;
  time: string;
  timezone: string;
  notes: string;
  hostName: string;
  hostAvatarUrl?: string | null;
}) {
  const timeSummary = getTimeSummary(date, time, timezone);
  const nativeSummary = timeSummary
    ? {
        when: new Intl.DateTimeFormat(undefined, {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }).format(timeSummary.scheduledDate),
        starts: timeSummary.relativeLabel,
        eastern: formatDateTimeInZone(timeSummary.scheduledDate, EASTERN_TIME_ZONE, {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
        }),
      }
    : null;
  const notesText = notes.trim() || "No additional notes provided.";
  const showMbtaLogo = isMbtaGame(selectedGame);
  const slotCount = getSlotCount(selectedRoutes);

  return (
    <div className="rounded-lg border border-white/10 bg-[#313338] p-4 text-white">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-action text-sm font-semibold text-white">
          NET
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-white">NET Shift Control</p>
            <span className="rounded bg-[#5865f2] px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none text-white">
              Bot
            </span>
            <span className="text-xs text-white/42">Today at {getGeneratedTimestamp()}</span>
          </div>

          <p className="mt-2 text-sm leading-6 text-white/78">React below to be notified or claim route support.</p>

          <div className="mt-3 rounded-lg border border-white/10 bg-black/18 px-3 py-2 text-sm leading-6 text-white/78">
            <p><strong className="text-white">When:</strong> {nativeSummary?.when ?? "Time not selected"}</p>
            <p><strong className="text-white">Starts:</strong> {nativeSummary?.starts ?? "Time not selected"}</p>
            <p><strong className="text-white">Eastern reference:</strong> {nativeSummary?.eastern ?? "Time not selected"}</p>
            <p className="mt-1 text-xs text-white/42">Discord renders When and Starts in each viewer’s local timezone.</p>
          </div>

          <div className="mt-3 overflow-hidden rounded-lg border border-white/10 bg-[#2b2d31]">
            <div className="border-l-4 border-action p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  {showMbtaLogo ? <MbtaLogoBadge compact /> : null}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold uppercase tracking-normal text-action-dark">Upcoming NET Shift</p>
                    <h3 className="mt-1 text-xl font-semibold tracking-normal text-white">{selectedGame.name}</h3>
                  </div>
                </div>
                <span className="w-fit rounded-full border border-action/40 bg-action/14 px-3 py-1 text-xs font-semibold uppercase tracking-normal text-action-dark">
                  Attendance Responses Open
                </span>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <DiscordField label="Location">{selectedGame.name}</DiscordField>
                <DiscordField label="Date">
                  <DateDisplay value={date} />
                </DiscordField>
                <DiscordField label="Time">
                  {timeSummary ? `${timeSummary.timeLabel} ${timeSummary.timezoneLabel}` : "Time not selected"}
                  {timeSummary ? <span className="block text-white/42">{timeSummary.relativeLabel}</span> : null}
                </DiscordField>
                <DiscordField label="Host">
                  <HostIdentity name={hostName} avatarUrl={hostAvatarUrl} size="sm" />
                </DiscordField>
              </div>

              <div className="mt-5 rounded-lg border border-white/8 bg-black/18 p-3">
                <p className="text-xs font-semibold uppercase tracking-normal text-white/38">Notes</p>
                <p className="mt-1 text-sm leading-6 text-white/78">{notesText}</p>
              </div>

              <div className="mt-5 rounded-lg border border-white/8 bg-black/18 p-3">
                <p className="text-xs font-semibold uppercase tracking-normal text-white/46">Slots needed</p>
                <div className="mt-2 flex flex-wrap gap-2 text-sm font-semibold text-white/82">
                  <span className="rounded-full border border-white/10 bg-white/8 px-3 py-1">
                    🦺 {slotCount} supervisor{slotCount === 1 ? "" : "s"}
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/8 px-3 py-1">👮 {slotCount} transit police</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export type AnnouncementImagePreviewProps = {
  mode?: "announcement" | "followup" | "closing";
  selectedGame: ScheduleGame;
  selectedRoutes: string[];
  date: string;
  time: string;
  timezone: string;
  notes: string;
  hostName: string;
  hostAvatarUrl?: string | null;
  voting?: {
    enabled?: boolean;
    minAttendance?: number | null;
  };
  slots?: AnnouncementSlotsPayload;
};

type AnnouncementSlotClaim = {
  route?: string;
  discordUserId?: string;
  name?: string;
  avatarUrl?: string | null;
  claimedAt?: string | null;
};

type AnnouncementSlotsPayload = {
  supervisor?: AnnouncementSlotClaim[];
  tpd?: AnnouncementSlotClaim[];
};

function ShiftClosingImageCard({ selectedGame }: { selectedGame: ScheduleGame }) {
  const backgroundImageSrc = selectedGame.announcementImageSrc ?? selectedGame.imageSrc;

  return (
    <div
      id="announcement-image-card"
      data-announcement-render-target="true"
      className="relative overflow-hidden rounded-lg border border-white/10 bg-black"
    >
      <img
        src={backgroundImageSrc}
        alt=""
        className="absolute inset-0 h-full w-full scale-[1.01] object-cover opacity-70 blur-[0.5px]"
      />
      <div className="absolute inset-0 bg-black/46" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/88 via-black/58 to-black/26" />
      <div className="relative flex aspect-[5/2] items-center p-8 sm:p-10 lg:p-12">
        <div className="max-w-2xl">
          <h3 className="announcement-title-shadow text-5xl font-semibold leading-none tracking-normal text-white sm:text-6xl">
            Shift Over
          </h3>
          <p className="announcement-copy-shadow mt-4 text-[17px] leading-7 text-white/82 sm:text-xl">
            Thank you for all who attended
          </p>
        </div>
      </div>
    </div>
  );
}

type SupportType = "Supervisor" | "Transit Police";

function getAttendanceCallout(voting: AnnouncementImagePreviewProps["voting"]) {
  if (typeof voting?.minAttendance === "number" && voting.minAttendance > 0) {
    return `Minimum attendance: ${voting.minAttendance} before shift time.`;
  }

  return "Attendance responses open until the shift time.";
}

function getSupportEmoji(supportType: SupportType) {
  return supportType === "Supervisor" ? "🦺" : "👮";
}

function SupportClaimAvatar({
  name,
  avatarUrl,
  supportType,
}: {
  name: string;
  avatarUrl?: string | null;
  supportType: SupportType;
}) {
  const initials = name.trim().slice(0, 1).toUpperCase() || "S";

  return (
    <span className="relative flex h-8 w-8 shrink-0 items-center justify-center">
      <span className="announcement-avatar-shadow flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-white/16 bg-action/18 text-sm font-semibold text-white">
        {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : initials}
      </span>
      <span
        className="announcement-no-text-shadow absolute -bottom-1 -right-1 text-base leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]"
        aria-label={supportType}
      >
        {getSupportEmoji(supportType)}
      </span>
    </span>
  );
}

function CompactSlotNeeds({ selectedRoutes }: { selectedRoutes: string[] }) {
  const slotCount = getSlotCount(selectedRoutes);
  const supervisorLabel = `${slotCount} supervisor${slotCount === 1 ? "" : "s"}`;
  const policeLabel = `${slotCount} transit police`;

  return (
    <div className="mt-5 border-t border-white/12 pt-4">
      <p className="text-xs font-semibold uppercase tracking-normal text-white/62">Slots needed</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-white/10 bg-white/8 px-3 py-2">
          <p className="truncate text-sm font-semibold text-white">🦺 {supervisorLabel}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/8 px-3 py-2">
          <p className="truncate text-sm font-semibold text-white">👮 {policeLabel}</p>
        </div>
      </div>
    </div>
  );
}

function getClaimedSupportSlots(slots?: AnnouncementSlotsPayload) {
  const typedSlots = [
    ...((slots?.supervisor ?? []).map((slot) => ({ ...slot, supportType: "Supervisor" as SupportType }))),
    ...((slots?.tpd ?? []).map((slot) => ({ ...slot, supportType: "Transit Police" as SupportType }))),
  ];

  return typedSlots
    .filter((slot) => Boolean(slot.discordUserId))
    .sort((a, b) => {
      const aTime = a.claimedAt ? Date.parse(a.claimedAt) : Number.MAX_SAFE_INTEGER;
      const bTime = b.claimedAt ? Date.parse(b.claimedAt) : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });
}

function ClaimedSupportCard({ slots }: { slots?: AnnouncementSlotsPayload }) {
  const claimedSlots = getClaimedSupportSlots(slots);

  return (
    <div className="announcement-glass-shadow rounded-lg border border-white/14 bg-black/44 p-5 backdrop-blur-md">
      <p className="text-xs font-semibold uppercase tracking-normal text-white/70">Route support</p>
      {claimedSlots.length > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {claimedSlots.map((slot) => {
            const displayName = slot.name?.trim() || "Discord user";

            return (
              <div
                key={`${slot.supportType}-${slot.route}-${slot.discordUserId}`}
                className="rounded-lg border border-white/12 bg-white/[0.07] px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <SupportClaimAvatar name={displayName} avatarUrl={slot.avatarUrl ?? null} supportType={slot.supportType} />
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="min-w-0 truncate text-sm font-semibold text-white">{displayName}</span>
                    <RoutePillLabel route={slot.route || "Route"} size="xs" className="shrink-0" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 text-sm leading-6 text-white/60">No route support claims yet.</p>
      )}
    </div>
  );
}

export function AnnouncementImageCard({
  mode = "announcement",
  selectedGame,
  selectedRoutes,
  date,
  time,
  timezone,
  notes,
  hostName,
  hostAvatarUrl,
  voting,
  slots,
}: AnnouncementImagePreviewProps) {
  if (mode === "closing") {
    return <ShiftClosingImageCard selectedGame={selectedGame} />;
  }

  const timeSummary = getTimeSummary(date, time, timezone, EASTERN_TIME_ZONE);
  const notesText = notes.trim() || "No additional notes provided.";
  const backgroundImageSrc = selectedGame.announcementImageSrc ?? selectedGame.imageSrc;
  const attendanceCallout = getAttendanceCallout(voting);
  const isFollowup = mode === "followup";

  return (
    <div
      id="announcement-image-card"
      data-announcement-render-target="true"
      className="relative overflow-hidden rounded-lg border border-white/10 bg-black"
    >
      <img
        src={backgroundImageSrc}
        alt=""
        className="absolute inset-0 h-full w-full scale-[1.01] object-cover opacity-62 blur-[0.5px]"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-black/88 via-black/50 to-black/28" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/72 via-transparent to-black/24" />
      <div className={["relative p-5 sm:p-6 lg:p-8", isFollowup ? "min-h-[28rem]" : "min-h-[30rem]"].join(" ")}>
        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <p className="announcement-copy-shadow text-xs font-semibold uppercase tracking-normal text-action-dark">
              New England Transit
            </p>
            <h3
              className={[
                "announcement-title-shadow mt-2 max-w-xl font-semibold tracking-normal text-white",
                isFollowup ? "text-5xl leading-none sm:text-6xl" : "text-4xl",
              ].join(" ")}
            >
              {isFollowup ? "Shift Happening" : "Shift Announcement"}
            </h3>
          </div>
          {!isFollowup ? (
            <div className="announcement-glass-shadow announcement-no-text-shadow w-fit rounded-full border border-action/40 bg-black/32 px-4 py-2 text-sm font-semibold text-action-dark backdrop-blur-md">
              Upcoming
            </div>
          ) : null}
        </div>

        {!isFollowup ? (
          <div className="mt-8 grid gap-3 md:grid-cols-3">
            <div className="announcement-glass-shadow rounded-lg border border-white/14 bg-black/38 p-4 backdrop-blur-md">
              <p className="text-xs font-semibold uppercase tracking-normal text-white/70">Location</p>
              <AnnouncementLocationName game={selectedGame} className="mt-2 text-lg font-semibold text-white" />
            </div>
            <div className="announcement-glass-shadow rounded-lg border border-white/14 bg-black/38 p-4 backdrop-blur-md">
              <p className="text-xs font-semibold uppercase tracking-normal text-white/70">Date</p>
              <div className="mt-2">
                <DateDisplay
                  value={date}
                  large
                  instant={timeSummary?.scheduledDate ?? null}
                  timeZone={EASTERN_TIME_ZONE}
                />
              </div>
            </div>
            <div className="announcement-glass-shadow rounded-lg border border-white/14 bg-black/38 p-4 backdrop-blur-md">
              <p className="text-xs font-semibold uppercase tracking-normal text-white/70">Time</p>
              <p className="mt-2 text-lg font-semibold text-white">
                {timeSummary ? timeSummary.timeLabel : "Time not selected"}
              </p>
              <p className="mt-1 text-sm text-white/76">
                {timeSummary ? `${timeSummary.timezoneLabel} · ${timeSummary.relativeLabel}` : getTimezoneLabel(timezone)}
              </p>
            </div>
          </div>
        ) : null}

        <div className={["grid gap-4 lg:grid-cols-[1.1fr_0.9fr]", isFollowup ? "mt-8" : "mt-6"].join(" ")}>
          <div className="announcement-glass-shadow rounded-lg border border-white/14 bg-black/44 p-5 backdrop-blur-md">
            {isFollowup ? (
              <>
                <p className="text-xs font-semibold uppercase tracking-normal text-white/70">Location</p>
                <AnnouncementLocationName game={selectedGame} className="mt-2 text-xl font-semibold text-white" />
                <div className="mt-5 border-t border-white/12 pt-4">
                  <p className="text-xs font-semibold uppercase tracking-normal text-white/70">Routes</p>
                </div>
              </>
            ) : null}
            {!isFollowup ? <p className="text-xs font-semibold uppercase tracking-normal text-white/70">Routes</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {selectedRoutes.length > 0 ? (
                selectedRoutes.map((route) => (
                  <RoutePillLabel key={route} route={route} size="sm" />
                ))
              ) : (
                <span className="text-sm text-white/54">No routes selected.</span>
              )}
            </div>
            {!isFollowup ? <CompactSlotNeeds selectedRoutes={selectedRoutes} /> : null}
          </div>

          <div className="announcement-glass-shadow rounded-lg border border-white/14 bg-black/44 p-5 backdrop-blur-md">
            <p className="text-xs font-semibold uppercase tracking-normal text-white/70">Host</p>
            <div className="mt-3">
              <HostIdentity name={hostName} avatarUrl={hostAvatarUrl} />
            </div>
            <p className="mt-5 text-xs font-semibold uppercase tracking-normal text-white/70">Notes</p>
            <p className="mt-2 text-sm leading-6 text-white/82">{notesText}</p>
          </div>
        </div>

        {isFollowup ? (
          <div className="mt-4">
            <ClaimedSupportCard slots={slots} />
          </div>
        ) : (
          <div className="announcement-glass-shadow mt-6 flex flex-col gap-3 rounded-lg border border-action/34 bg-black/36 p-4 backdrop-blur-md md:flex-row md:items-center md:justify-between">
            <p className="text-[17px] font-semibold text-white">React with the NET emoji to be notified.</p>
            <p className="text-sm text-white/78">{attendanceCallout}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function RenderedAnnouncementImagePreview(props: AnnouncementImagePreviewProps) {
  return (
    <div className="rounded-lg border border-white/10 bg-black/44 p-3">
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <p className="text-xs font-semibold uppercase tracking-normal text-white/42">Rendered image preview</p>
        <p className="text-xs text-white/42">Bot-generated announcement asset</p>
      </div>
      <AnnouncementImageCard {...props} />
    </div>
  );
}

function DiscordAnnouncementPreviewModal({
  selectedGame,
  selectedRoutes,
  date,
  time,
  timezone,
  notes,
  hostName,
  hostAvatarUrl,
  mode,
  onModeChange,
  onClose,
}: {
  selectedGame: Game;
  selectedRoutes: string[];
  date: string;
  time: string;
  timezone: string;
  notes: string;
  hostName: string;
  hostAvatarUrl?: string | null;
  mode: DiscordPreviewMode;
  onModeChange: (mode: DiscordPreviewMode) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 px-4 py-6 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="discord-preview-title">
      <div className="schedule-modal-enter max-h-[calc(100vh-3rem)] w-full max-w-6xl overflow-y-auto rounded-lg border border-white/10 bg-[#070b14]">
        <div className="sticky top-0 z-10 border-b border-white/10 bg-[#070b14]/92 p-4 backdrop-blur-xl sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-normal text-action-dark">Discord announcement preview</p>
              <h2 id="discord-preview-title" className="mt-2 text-2xl font-semibold tracking-normal text-white">
                Preview bot announcement
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/58">
                Design-only mockup of how the selected shift could appear in the announcement channel.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <DiscordPreviewToggle mode={mode} onModeChange={onModeChange} />
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-11 w-11 items-center justify-center rounded-full border border-white/14 bg-white/8 text-white outline-none transition duration-200 hover:border-white/24 hover:bg-white/12 active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus"
                aria-label="Close Discord preview"
              >
                <SFSymbol name="xmark" className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[0.34fr_0.66fr]">
          <aside className="rounded-lg border border-white/10 bg-white/[0.035] p-4">
            <p className="text-xs font-semibold uppercase tracking-normal text-white/42">Post data</p>
            <div className="mt-4 space-y-4">
              <DiscordField label="Channel">#shift-announcements</DiscordField>
              <DiscordField label="Bot">NET Shift Control</DiscordField>
              <DiscordField label="Host">
                <HostIdentity name={hostName} avatarUrl={hostAvatarUrl} size="sm" />
              </DiscordField>
              <DiscordField label="Status">Attendance Responses Open</DiscordField>
            </div>
          </aside>

          <div key={mode} className="schedule-step-enter min-w-0">
            {mode === "image" ? (
              <RenderedAnnouncementImagePreview
                selectedGame={selectedGame}
                selectedRoutes={selectedRoutes}
                date={date}
                time={time}
                timezone={timezone}
                notes={notes}
                hostName={hostName}
                hostAvatarUrl={hostAvatarUrl}
              />
            ) : (
              <DiscordEmbedPreview
                selectedGame={selectedGame}
                selectedRoutes={selectedRoutes}
                date={date}
                time={time}
                timezone={timezone}
                notes={notes}
                hostName={hostName}
                hostAvatarUrl={hostAvatarUrl}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ShiftPreviewStep({
  selectedGame,
  selectedRoutes,
  date,
  time,
  timezone,
  notes,
}: {
  selectedGame: Game;
  selectedRoutes: string[];
  date: string;
  time: string;
  timezone: string;
  notes: string;
}) {
  const timeSummary = getTimeSummary(date, time, timezone);
  const showMbtaLogo = isMbtaGame(selectedGame);

  return (
    <div className="space-y-6 schedule-preview-enter">
      <StepHeader icon="checkmark" label="Final Review" title="Preview shift">
        Confirm the shift plan before scheduling it or setting a minimum attendance expectation.
      </StepHeader>

      <div className="grid gap-3 md:grid-cols-2">
        <PreviewItem label="Game">
          <span className="flex items-center gap-3">
            {showMbtaLogo ? <MbtaLogoBadge compact /> : null}
            <span>{selectedGame.name}</span>
          </span>
        </PreviewItem>
        <PreviewItem label="Routes">
          <div className="flex flex-wrap gap-2">
            {selectedRoutes.map((route) => (
              <RoutePillLabel key={route} route={route} size="sm" />
            ))}
          </div>
        </PreviewItem>
        <PreviewItem label="Date">
          <DateDisplay value={date} large />
        </PreviewItem>
        <PreviewItem label="Time">
          {timeSummary ? (
            <div>
              <p>{timeSummary.timeLabel}</p>
              <p className="mt-1 text-sm font-normal text-white/56">
                {timeSummary.timezoneLabel} · {timeSummary.relativeLabel}
              </p>
            </div>
          ) : (
            "Not selected"
          )}
        </PreviewItem>
        <PreviewItem label="Timezone">{timeSummary?.timezoneLabel ?? getTimezoneLabel(timezone)}</PreviewItem>
        <PreviewItem label="Notes">
          <p className={notes.trim() ? "font-normal text-white/82" : "font-normal text-white/42"}>
            {notes.trim() || "No notes added."}
          </p>
        </PreviewItem>
        <div className="md:col-span-2">
          <PreviewItem label="Slots">
            <SlotSummary selectedRoutes={selectedRoutes} />
          </PreviewItem>
        </div>
      </div>
    </div>
  );
}

function FlowButton({
  children,
  variant = "secondary",
  disabled = false,
  onClick,
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  disabled?: boolean;
  onClick: () => void;
}) {
  const variants = {
    primary: "border-action bg-action text-white hover:bg-action-focus",
    secondary: "border-white/14 bg-white/8 text-white hover:border-white/24 hover:bg-white/12",
    ghost: "border-action bg-transparent text-action-dark hover:bg-action hover:text-white",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        "inline-flex min-h-11 items-center justify-center rounded-full border px-5 text-[17px] font-normal outline-none transition duration-200 active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black",
        variants[variant],
        disabled ? "cursor-not-allowed opacity-45 hover:bg-white/8 hover:text-white" : "",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function PreviewMessageButton({ disabled = false, onClick }: { disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-haspopup="dialog"
      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-white/14 bg-white/8 px-5 text-[17px] font-normal text-white outline-none transition duration-200 hover:border-white/24 hover:bg-white/12 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black sm:w-auto"
    >
      <SFSymbol name="note.text" className="h-5 w-5 text-action-dark" />
      Preview Message
    </button>
  );
}

export function ScheduleShiftFlow({
  games = defaultScheduleGames,
  theme,
  hostName = "Shift Supervisor",
  hostAvatarUrl = null,
  onCancel,
  onSubmitShift,
  onSubmitSuccess,
}: ScheduleShiftFlowProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [selectedGameId, setSelectedGameId] = useState<GameId | null>(null);
  const [selectedRoutes, setSelectedRoutes] = useState<string[]>([]);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [timezone, setTimezone] = useState(DEFAULT_TIME_ZONE);
  const [notes, setNotes] = useState("");
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionTone, setActionTone] = useState<"neutral" | "success" | "error">("neutral");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showVoteInfo, setShowVoteInfo] = useState(false);
  const [isDiscordPreviewOpen, setIsDiscordPreviewOpen] = useState(false);
  const [discordPreviewMode, setDiscordPreviewMode] = useState<DiscordPreviewMode>("image");
  const isLight = theme === "light";
  const availableGames = games.length > 0 ? games : defaultScheduleGames;

  const currentStep = scheduleSteps[currentStepIndex];
  const selectedGame = useMemo(
    () => availableGames.find((game) => game.id === selectedGameId) ?? null,
    [availableGames, selectedGameId],
  );

  const completedSteps = useMemo(() => {
    const completed = new Set<StepId>();
    if (selectedGame) completed.add("game");
    if (selectedRoutes.length > 0) completed.add("routes");
    if (date && time && timezone) completed.add("time");
    if (currentStepIndex > 3 || notes.trim()) completed.add("notes");
    if (currentStepIndex === 4) completed.add("preview");
    return completed;
  }, [currentStepIndex, date, notes, selectedGame, selectedRoutes.length, time, timezone]);

  function isStepCompleteForGate(stepId: StepId) {
    if (stepId === "game") return Boolean(selectedGame);
    if (stepId === "routes") return selectedRoutes.length > 0;
    if (stepId === "time") return Boolean(date && time && timezone);
    return true;
  }

  function canVisitStep(stepIndex: number) {
    if (stepIndex <= currentStepIndex) {
      return true;
    }

    return scheduleSteps.slice(0, stepIndex).every((step) => isStepCompleteForGate(step.id));
  }

  function canContinueCurrentStep() {
    return isStepCompleteForGate(currentStep.id);
  }

  function handleStepSelect(stepIndex: number) {
    if (!canVisitStep(stepIndex)) {
      return;
    }

    setActionNotice(null);
    setShowVoteInfo(false);
    setIsDiscordPreviewOpen(false);
    setCurrentStepIndex(stepIndex);
  }

  function handleGameSelect(game: Game) {
    setSelectedGameId(game.id);
    setSelectedRoutes([]);
    setActionNotice(null);
    setShowVoteInfo(false);
    setIsDiscordPreviewOpen(false);
  }

  function handleRouteToggle(route: string) {
    setSelectedRoutes((currentRoutes) =>
      currentRoutes.includes(route)
        ? currentRoutes.filter((currentRoute) => currentRoute !== route)
        : [...currentRoutes, route],
    );
    setActionNotice(null);
    setShowVoteInfo(false);
    setIsDiscordPreviewOpen(false);
  }

  function handleNext() {
    if (!canContinueCurrentStep()) {
      return;
    }

    setActionNotice(null);
    setShowVoteInfo(false);
    setIsDiscordPreviewOpen(false);
    setCurrentStepIndex((index) => Math.min(index + 1, scheduleSteps.length - 1));
  }

  function handleBack() {
    setActionNotice(null);
    setShowVoteInfo(false);
    setIsDiscordPreviewOpen(false);
    setCurrentStepIndex((index) => Math.max(index - 1, 0));
  }

  function buildShiftPayload(mode: ScheduleSubmitMode): ShiftPayload | null {
    if (!selectedGame || selectedRoutes.length === 0) {
      setActionTone("error");
      setActionNotice("Select a game and at least one route before creating a shift.");
      return null;
    }

    const scheduledResolution = resolveZonedDateTime(date, time, timezone);
    const scheduledDate = scheduledResolution.date;
    if (!scheduledDate || scheduledResolution.status === "nonexistent" || scheduledResolution.status === "invalid") {
      setActionTone("error");
      setActionNotice(scheduledResolution.message || "Select a valid date, time, and timezone before creating a shift.");
      return null;
    }

    return {
      gameSlug: selectedGame.id,
      routes: selectedRoutes,
      scheduledTimeUtc: scheduledDate.toISOString(),
      timezone,
      notes: notes.trim() || null,
      votingEnabled: mode === "vote",
    };
  }

  async function handleSubmit(mode: ScheduleSubmitMode) {
    if (isSubmitting) {
      return;
    }

    const payload = buildShiftPayload(mode);
    if (!payload) {
      return;
    }

    setIsSubmitting(true);
    setActionTone("neutral");
    setActionNotice(mode === "vote" ? "Scheduling with attendance responses..." : "Scheduling shift...");
    setShowVoteInfo(false);
    setIsDiscordPreviewOpen(false);

    try {
      await onSubmitShift(payload, mode);
      setActionTone("success");
      setActionNotice(
        mode === "vote"
          ? "Shift scheduled with attendance responses. Discord announcement queued automatically."
          : "Shift scheduled. Discord announcement queued automatically.",
      );

      window.setTimeout(() => {
        void onSubmitSuccess(mode);
      }, 650);
    } catch (error) {
      setActionTone("error");
      setActionNotice(error instanceof Error ? error.message : "The shift could not be scheduled. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const validationMessage =
    currentStep.id === "game" || currentStep.id === "routes" || currentStep.id === "time"
      ? validationMessages[currentStep.id]
      : null;

  return (
    <main className="flex flex-1 px-4 py-8 sm:px-6 lg:px-8">
      <section className="mx-auto w-full max-w-6xl" aria-labelledby="schedule-shift-title">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-normal text-action-dark">Supervisor Tools</p>
            <h1
              id="schedule-shift-title"
              className={[
                "mt-3 text-4xl font-semibold tracking-normal sm:text-5xl",
                isLight ? "text-ink" : "text-white",
              ].join(" ")}
            >
              Schedule a Shift
            </h1>
            <p className={["mt-4 max-w-2xl text-[17px] leading-7", isLight ? "text-ink/68" : "text-white/68"].join(" ")}>
              Complete each section, then review the shift plan before creating a scheduled shift.
            </p>
          </div>
          <div className="w-fit rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-white/62">
            Connected to shift API
          </div>
        </div>

        <div className="space-y-4">
          <StepIndicator
            currentStep={currentStep.id}
            completedSteps={completedSteps}
            canVisitStep={canVisitStep}
            onStepSelect={handleStepSelect}
          />

          <div className="rounded-lg border border-white/10 bg-black/42 p-5 backdrop-blur-xl sm:p-6 lg:p-8">
            <div key={currentStep.id} className="schedule-step-enter">
              {currentStep.id === "game" ? (
                <GameSelectionStep games={availableGames} selectedGameId={selectedGameId} onSelectGame={handleGameSelect} />
              ) : null}

              {currentStep.id === "routes" && selectedGame ? (
                <RouteSelectionStep
                  selectedGame={selectedGame}
                  selectedRoutes={selectedRoutes}
                  onToggleRoute={handleRouteToggle}
                />
              ) : null}

              {currentStep.id === "time" ? (
                <DateTimeStep
                  date={date}
                  time={time}
                  timezone={timezone}
                  onDateChange={(value) => {
                    setDate(value);
                    setActionNotice(null);
                  }}
                  onTimeChange={(value) => {
                    setTime(value);
                    setActionNotice(null);
                  }}
                  onTimezoneChange={(value) => {
                    setTimezone(value);
                    setActionNotice(null);
                  }}
                />
              ) : null}

              {currentStep.id === "notes" ? (
                <NotesStep
                  notes={notes}
                  onNotesChange={(value) => {
                    setNotes(value);
                    setActionNotice(null);
                  }}
                />
              ) : null}

              {currentStep.id === "preview" && selectedGame ? (
                <ShiftPreviewStep
                  selectedGame={selectedGame}
                  selectedRoutes={selectedRoutes}
                  date={date}
                  time={time}
                  timezone={timezone}
                  notes={notes}
                />
              ) : null}
            </div>

            <div className="mt-8 border-t border-white/10 pt-5">
              {currentStep.id === "preview" ? (
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <PreviewMessageButton
                    disabled={isSubmitting}
                    onClick={() => {
                      setActionNotice(null);
                      setShowVoteInfo(false);
                      setIsDiscordPreviewOpen(true);
                    }}
                  />
                  <div className="relative flex w-full flex-col gap-3 sm:flex-row sm:justify-end lg:w-auto">
                    {showVoteInfo ? (
                      <div className="schedule-step-enter sm:absolute sm:bottom-full sm:right-24 sm:mb-3 sm:w-96">
                        <InfoCallout>
                          Attendance responses let you set a minimum expected turnout. If not enough people react
                          before the shift time, the shift may not be hosted.
                        </InfoCallout>
                      </div>
                    ) : null}
                    <FlowButton onClick={onCancel} disabled={isSubmitting}>Cancel</FlowButton>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActionNotice(null);
                          setShowVoteInfo((value) => !value);
                        }}
                        disabled={isSubmitting}
                        className="inline-flex min-h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/14 bg-white/8 text-white outline-none transition duration-200 hover:border-action/60 hover:text-action-dark active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                        aria-expanded={showVoteInfo}
                        aria-label="Show minimum attendance information"
                      >
                        <SFSymbol name="info.circle" className="h-5 w-5" />
                      </button>
                      <FlowButton variant="ghost" onClick={() => void handleSubmit("vote")} disabled={isSubmitting}>
                        {isSubmitting ? "Working..." : "Attendance responses"}
                      </FlowButton>
                    </div>
                    <FlowButton variant="primary" onClick={() => void handleSubmit("schedule")} disabled={isSubmitting}>
                      {isSubmitting ? "Scheduling..." : "Schedule"}
                    </FlowButton>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <FlowButton onClick={onCancel} disabled={isSubmitting}>Cancel</FlowButton>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    {validationMessage && !canContinueCurrentStep() ? (
                      <p className="text-sm text-white/48">{validationMessage}</p>
                    ) : null}
                    {currentStepIndex > 0 ? <FlowButton onClick={handleBack} disabled={isSubmitting}>Back</FlowButton> : null}
                    <FlowButton variant="primary" onClick={handleNext} disabled={!canContinueCurrentStep() || isSubmitting}>
                      {currentStep.id === "notes" ? "Preview" : "Continue"}
                    </FlowButton>
                  </div>
                </div>
              )}

              {actionNotice ? (
                <p
                  className={[
                    "mt-4 rounded-lg border px-4 py-3 text-sm",
                    actionTone === "success"
                      ? "border-emerald-400/24 bg-emerald-400/10 text-emerald-100"
                      : actionTone === "error"
                        ? "border-red-400/24 bg-red-400/10 text-red-100"
                        : "border-white/10 bg-white/[0.04] text-white/62",
                  ].join(" ")}
                  aria-live="polite"
                >
                  {actionNotice}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {isDiscordPreviewOpen && selectedGame ? (
        <DiscordAnnouncementPreviewModal
          selectedGame={selectedGame}
          selectedRoutes={selectedRoutes}
          date={date}
          time={time}
          timezone={timezone}
          notes={notes}
          hostName={hostName}
          hostAvatarUrl={hostAvatarUrl}
          mode={discordPreviewMode}
          onModeChange={setDiscordPreviewMode}
          onClose={() => setIsDiscordPreviewOpen(false)}
        />
      ) : null}
    </main>
  );
}
