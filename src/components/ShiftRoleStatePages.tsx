import type { ReactNode } from "react";
import type { CurrentShift, ShiftLiveState, ShiftPlayerPresence, ShiftServerState } from "../shifts";
import OperatorTimetablePanel from "./OperatorTimetablePanel";
import { SFSymbol } from "./SFSymbol";

type Theme = "dark" | "light";

function RoutePillLabel({ route }: { route: string }) {
  return (
    <span className="announcement-no-text-shadow inline-flex items-center rounded-full bg-[#FFC72C] px-3 py-1 text-sm font-semibold text-black shadow-[0_6px_14px_rgba(0,0,0,0.24)] ring-1 ring-black/10">
      {route}
    </span>
  );
}

type ShiftRolePageBaseProps = {
  roleTitle: string;
  theme: Theme;
  onBack: () => void;
};

function getSurfaceClasses(theme: Theme) {
  return theme === "light"
    ? {
        text: "text-ink",
        muted: "text-ink/64",
        surface: "border-black/10 bg-white/74",
        icon: "border-black/10 bg-white/80 text-action",
        secondary:
          "border-black/12 bg-white/78 text-ink hover:border-black/20 hover:bg-white focus-visible:ring-offset-white",
      }
    : {
        text: "text-white",
        muted: "text-white/64",
        surface: "border-white/10 bg-white/[0.04]",
        icon: "border-white/10 bg-white/8 text-action-dark",
        secondary:
          "border-white/14 bg-white/8 text-white hover:border-white/24 hover:bg-white/12 focus-visible:ring-offset-black",
      };
}

function formatShiftStatus(status: string) {
  return status
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
    .join(" ");
}

function getAnnouncementStatus(shift: CurrentShift) {
  const announcement = shift.discord?.announcement;
  if (!announcement) {
    return {
      label: "Queue pending",
      tone: "muted" as const,
      detail: "Discord announcements are queued automatically when a shift is scheduled. Refresh if this does not update.",
      url: null,
    };
  }

  if (announcement.postStatus === "posted") {
    return {
      label: "Posted",
      tone: "success" as const,
      detail:
        announcement.renderStatus === "failed"
          ? "Posted with a fallback embed after image rendering failed."
          : "Discord announcement is live.",
      url: announcement.url || null,
    };
  }

  if (announcement.postStatus === "failed") {
    return {
      label: "Failed",
      tone: "error" as const,
      detail: announcement.errorMessage || "Discord announcement could not be posted.",
      url: announcement.url || null,
    };
  }

  return {
    label: "Pending",
    tone: "pending" as const,
    detail: "Queued for the Discord bot worker.",
    url: announcement.url || null,
  };
}

function getShiftServerStatus(shift: CurrentShift) {
  const server = shift.server;
  const normalizedShiftStatus = shift.status.toLowerCase();
  const normalizedServerStatus = server?.status?.toLowerCase() ?? "none";

  if (server?.ready) {
    return {
      label: normalizedServerStatus === "online" ? "Server online" : "Reserved server ready",
      detail:
        normalizedServerStatus === "online"
          ? "The target game server is reporting heartbeats."
          : "The Roblox hub can route users into the reserved server.",
    };
  }

  if (normalizedServerStatus === "lease") {
    return {
      label: "Preparing server",
      detail: "A hub server is creating the reserved Roblox server.",
    };
  }

  if (normalizedShiftStatus === "scheduled") {
    return {
      label: "Not started",
      detail: "The hub will prepare a reserved server after the shift starts.",
    };
  }

  if (normalizedShiftStatus === "starting" || normalizedShiftStatus === "active") {
    return {
      label: "Waiting for hub",
      detail: "Open the Roblox hub to prepare or join the shift server.",
    };
  }

  return {
    label: "Unavailable",
    detail: "No Roblox server is attached to this shift.",
  };
}

function formatShiftTime(shift: CurrentShift) {
  if (!shift.scheduledStartAt) return null;

  const date = new Date(shift.scheduledStartAt);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: shift.timezone || undefined,
  }).format(date);
}

function formatShiftDateParts(shift: CurrentShift) {
  if (!shift.scheduledStartAt) {
    return {
      weekday: "Not scheduled",
      date: "No date selected",
    };
  }

  const date = new Date(shift.scheduledStartAt);
  if (Number.isNaN(date.getTime())) {
    return {
      weekday: "Not scheduled",
      date: "No date selected",
    };
  }

  return {
    weekday: new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      timeZone: shift.timezone || undefined,
    }).format(date),
    date: new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: shift.timezone || undefined,
    }).format(date),
  };
}

function formatShiftTimeParts(shift: CurrentShift) {
  if (!shift.scheduledStartAt) return null;

  const date = new Date(shift.scheduledStartAt);
  if (Number.isNaN(date.getTime())) return null;

  const timeLabel = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: shift.timezone || undefined,
  }).format(date);

  const timezoneLabel = shift.timezone
    ? new Intl.DateTimeFormat(undefined, {
        timeZone: shift.timezone,
        timeZoneName: "long",
      })
        .formatToParts(date)
        .find((part) => part.type === "timeZoneName")?.value ?? shift.timezone
    : "Local time";

  return {
    timeLabel,
    timezoneLabel,
  };
}

function formatRelativeTime(value: string | null | undefined) {
  if (!value) return "No recent update";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No recent update";

  const diffSeconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (diffSeconds < 10) return "just now";
  if (diffSeconds < 60) return `${diffSeconds}s ago`;

  const diffMinutes = Math.round(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.round(diffMinutes / 60);
  return `${diffHours}h ago`;
}

function getCurrentShiftCopy(status: string) {
  const normalizedStatus = status.toLowerCase();

  if (normalizedStatus === "scheduled") {
    return {
      icon: "calendar" as const,
      label: "Scheduled shift",
      title: "Shift scheduled.",
      description: "A private shift is on the board. Operators can review the details before it starts.",
    };
  }

  if (normalizedStatus === "starting") {
    return {
      icon: "clock" as const,
      label: "Shift starting",
      title: "Shift is starting.",
      description: "The shift is opening now. Use the Roblox hub when you are ready to enter the server.",
    };
  }

  if (normalizedStatus === "active") {
    return {
      icon: "map.pin" as const,
      label: "Active shift",
      title: "Shift is running.",
      description: "A private shift is active. Join through the hub and refresh your status after entering the server.",
    };
  }

  return {
    icon: "info.circle" as const,
    label: formatShiftStatus(status),
    title: "Shift details.",
    description: "Review the current private shift information from NET Shifts.",
  };
}

function LiveStatusTile({
  theme,
  label,
  value,
  detail,
}: {
  theme: Theme;
  label: string;
  value: ReactNode;
  detail?: ReactNode;
}) {
  const styles = getSurfaceClasses(theme);

  return (
    <div className={["rounded-lg border p-4 text-left backdrop-blur-xl", styles.surface].join(" ")}>
      <p className="text-xs font-semibold uppercase tracking-normal text-white/42">{label}</p>
      <div className={["mt-2 text-xl font-semibold leading-7", styles.text].join(" ")}>{value}</div>
      {detail ? <div className={["mt-1 text-sm leading-6", styles.muted].join(" ")}>{detail}</div> : null}
    </div>
  );
}

function LiveStatePanel({
  theme,
  liveState,
  activePresence,
  activeServer,
}: {
  theme: Theme;
  liveState?: ShiftLiveState | null;
  activePresence?: ShiftPlayerPresence | null;
  activeServer?: ShiftServerState | null;
}) {
  const styles = getSurfaceClasses(theme);
  const players = liveState?.counts?.players ?? liveState?.players?.length ?? 0;
  const buses = liveState?.counts?.buses ?? liveState?.buses?.length ?? 0;
  const server = activeServer ?? liveState?.server ?? null;
  const status = server?.status ? formatShiftStatus(server.status) : "Waiting";

  return (
    <div className={["mt-6 rounded-lg border p-4 text-left backdrop-blur-xl sm:p-5", styles.surface].join(" ")}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-normal text-action-dark">Live shift check</p>
          <p className={["mt-1 text-[17px] font-semibold", styles.text].join(" ")}>
            {activePresence ? "Your Roblox account is confirmed." : "Waiting for your Roblox presence."}
          </p>
        </div>
        <p className={["text-sm leading-6", styles.muted].join(" ")}>
          Updated {formatRelativeTime(liveState?.lastUpdatedAt ?? server?.heartbeatAt)}
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <LiveStatusTile
          theme={theme}
          label="Players"
          value={players}
          detail={`Confirmed in server${liveState?.staleSeconds?.players ? ` within ${liveState.staleSeconds.players}s` : ""}`}
        />
        <LiveStatusTile
          theme={theme}
          label="Buses"
          value={buses}
          detail={`Reporting live${liveState?.staleSeconds?.buses ? ` within ${liveState.staleSeconds.buses}s` : ""}`}
        />
        <LiveStatusTile
          theme={theme}
          label="Server"
          value={status}
          detail={server?.heartbeatAt ? `Heartbeat ${formatRelativeTime(server.heartbeatAt)}` : "No heartbeat yet"}
        />
      </div>

      {activePresence ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <LiveStatusTile
            theme={theme}
            label="Route"
            value={activePresence.routeCode || "Unassigned"}
            detail={activePresence.currentStopCode ? `Stop ${activePresence.currentStopCode}` : "No stop reported"}
          />
          <LiveStatusTile
            theme={theme}
            label="Vehicle"
            value={activePresence.vehicle || "Not assigned"}
            detail={activePresence.team || activePresence.role || "No role reported"}
          />
          <LiveStatusTile
            theme={theme}
            label="Last seen"
            value={formatRelativeTime(activePresence.lastSeenAt)}
            detail={activePresence.username || activePresence.displayName || "Linked Roblox account"}
          />
        </div>
      ) : null}
    </div>
  );
}

function ShiftSummaryCard({ shift, theme }: { shift: CurrentShift; theme: Theme }) {
  const styles = getSurfaceClasses(theme);
  const shiftTime = formatShiftTime(shift);

  return (
    <div className={["mt-6 rounded-lg border p-4 text-left backdrop-blur-xl", styles.surface].join(" ")}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-normal text-action-dark">
            {formatShiftStatus(shift.status)}
          </p>
          <p className={["mt-2 text-xl font-semibold", styles.text].join(" ")}>{shift.game.name}</p>
        </div>
        {shiftTime ? (
          <p className={["text-sm leading-6 sm:text-right", styles.muted].join(" ")}>{shiftTime}</p>
        ) : null}
      </div>

      {shift.routes.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {shift.routes.map((route) => (
            <RoutePillLabel key={route} route={route} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function SummaryTile({
  theme,
  label,
  children,
}: {
  theme: Theme;
  label: string;
  children: ReactNode;
}) {
  const styles = getSurfaceClasses(theme);

  return (
    <div className={["rounded-lg border p-4 text-left backdrop-blur-xl", styles.surface].join(" ")}>
      <p className="text-xs font-semibold uppercase tracking-normal text-white/42">{label}</p>
      <div className={["mt-2 text-[17px] font-semibold leading-7", styles.text].join(" ")}>{children}</div>
    </div>
  );
}

function ActionButton({
  children,
  variant = "secondary",
  disabled = false,
  onClick,
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  disabled?: boolean;
  onClick: () => void;
}) {
  const variants = {
    primary: "border-action bg-action text-white hover:bg-action-focus",
    secondary: "border-white/14 bg-white/8 text-white hover:border-white/24 hover:bg-white/12",
    danger: "border-red-400/24 bg-red-400/10 text-red-100 hover:border-red-300/40 hover:bg-red-400/16",
    ghost: "border-action bg-transparent text-action-dark hover:bg-action hover:text-white",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        "inline-flex min-h-11 items-center justify-center rounded-full border px-5 text-[17px] font-normal outline-none transition duration-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black",
        variants[variant],
      ].join(" ")}
    >
      {children}
    </button>
  );
}

export function CurrentShiftSummaryPage({
  roleTitle,
  theme,
  currentShift,
  canManageShifts,
  hubDeepLink,
  isRefreshing,
  pendingAction,
  actionNotice,
  actionError,
  onBack,
  onRefresh,
  onEdit,
  onCancelShift,
  onStartShift,
  onEndShift,
}: ShiftRolePageBaseProps & {
  currentShift: CurrentShift;
  canManageShifts: boolean;
  hubDeepLink: string | null;
  isRefreshing: boolean;
  pendingAction: "cancel" | "start" | "end" | null;
  actionNotice: string | null;
  actionError: string | null;
  onRefresh: () => void;
  onEdit: () => void;
  onCancelShift: () => void;
  onStartShift: () => void;
  onEndShift: () => void;
}) {
  const styles = getSurfaceClasses(theme);
  const copy = getCurrentShiftCopy(currentShift.status);
  const dateParts = formatShiftDateParts(currentShift);
  const timeParts = formatShiftTimeParts(currentShift);
  const normalizedStatus = currentShift.status.toLowerCase();
  const canEditOrCancelOrStart = canManageShifts && normalizedStatus === "scheduled";
  const canEnd = canManageShifts && (normalizedStatus === "starting" || normalizedStatus === "active");
  const isActionPending = pendingAction !== null;
  const announcementStatus = getAnnouncementStatus(currentShift);
  const serverStatus = getShiftServerStatus(currentShift);

  return (
    <main className="flex flex-1 px-4 py-8 sm:px-6 lg:px-8">
      <section className="mx-auto w-full max-w-5xl" aria-labelledby="current-shift-title">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className={["flex h-14 w-14 items-center justify-center rounded-full border backdrop-blur-xl", styles.icon].join(" ")}>
              <SFSymbol name={copy.icon} className="h-6 w-6" />
            </div>
            <p className="mt-5 text-sm font-semibold uppercase tracking-normal text-action-dark">{copy.label}</p>
            <h1 id="current-shift-title" className={["mt-3 text-4xl font-semibold tracking-normal sm:text-5xl", styles.text].join(" ")}>
              {copy.title}
            </h1>
            <p className={["mt-4 max-w-2xl text-[17px] leading-7", styles.muted].join(" ")}>{copy.description}</p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
            <ActionButton variant="secondary" disabled={isRefreshing || isActionPending} onClick={onBack}>
              Back to roles
            </ActionButton>
            <ActionButton variant="ghost" disabled={isRefreshing || isActionPending} onClick={onRefresh}>
              {isRefreshing ? "Refreshing..." : "Refresh"}
            </ActionButton>
          </div>
        </div>

        <div className="mt-6 rounded-lg border border-white/10 bg-black/42 p-5 backdrop-blur-xl sm:p-6">
          <div className="grid gap-3 md:grid-cols-2">
            <SummaryTile theme={theme} label="Game">
              {currentShift.game.name}
            </SummaryTile>
            <SummaryTile theme={theme} label="Routes">
              {currentShift.routes.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {currentShift.routes.map((route) => (
                    <RoutePillLabel key={route} route={route} />
                  ))}
                </div>
              ) : (
                "No routes selected"
              )}
            </SummaryTile>
            <SummaryTile theme={theme} label="Date">
              <div>
                <p className="text-xl">{dateParts.weekday}</p>
                <p className="mt-1 text-sm font-normal text-white/56">{dateParts.date}</p>
              </div>
            </SummaryTile>
            <SummaryTile theme={theme} label="Time">
              {timeParts ? (
                <div>
                  <p>{timeParts.timeLabel}</p>
                  <p className="mt-1 text-sm font-normal text-white/56">{timeParts.timezoneLabel}</p>
                </div>
              ) : (
                "No time selected"
              )}
            </SummaryTile>
            <SummaryTile theme={theme} label="Status">
              {formatShiftStatus(currentShift.status)}
            </SummaryTile>
            <SummaryTile theme={theme} label="Roblox server">
              <div>
                <p>{serverStatus.label}</p>
                <p className="mt-1 text-sm font-normal text-white/56">{serverStatus.detail}</p>
              </div>
            </SummaryTile>
            <SummaryTile theme={theme} label="Notes">
              <p className={currentShift.notes ? "font-normal text-white/82" : "font-normal text-white/42"}>
                {currentShift.notes || "No notes added."}
              </p>
            </SummaryTile>
            <SummaryTile theme={theme} label="Discord announcement">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={[
                      "rounded-full px-3 py-1 text-sm font-semibold",
                      announcementStatus.tone === "success"
                        ? "bg-emerald-400/14 text-emerald-100"
                        : announcementStatus.tone === "error"
                          ? "bg-red-400/14 text-red-100"
                          : announcementStatus.tone === "pending"
                            ? "bg-action/18 text-action-dark"
                            : "bg-white/8 text-white/62",
                    ].join(" ")}
                  >
                    {announcementStatus.label}
                  </span>
                  {currentShift.discord?.rsvpCount ? (
                    <span className="text-sm font-normal text-white/52">
                      {currentShift.discord.rsvpCount} RSVP{currentShift.discord.rsvpCount === 1 ? "" : "s"}
                    </span>
                  ) : null}
                </div>
                <p className="text-sm font-normal leading-6 text-white/58">{announcementStatus.detail}</p>
                {announcementStatus.url ? (
                  <a
                    href={announcementStatus.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex text-sm font-semibold text-action-dark underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-focus"
                  >
                    Open Discord message
                  </a>
                ) : null}
              </div>
            </SummaryTile>
          </div>

          <div className="mt-6 border-t border-white/10 pt-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className={["text-sm font-semibold", styles.text].join(" ")}>Shift controls</p>
                <p className={["mt-1 text-sm leading-6", styles.muted].join(" ")}>
                  {canManageShifts
                    ? "Supervisor actions are available for the current shift status. Discord announcements are automatic."
                    : "Management actions require Discord Supervisor+ permissions."}
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                {hubDeepLink && (normalizedStatus === "starting" || normalizedStatus === "active") ? (
                  <PrimaryLink href={hubDeepLink}>Open Roblox hub</PrimaryLink>
                ) : null}
                {canEditOrCancelOrStart ? (
                  <>
                    <ActionButton disabled={isActionPending} onClick={onEdit}>
                      Edit
                    </ActionButton>
                    <ActionButton variant="danger" disabled={isActionPending} onClick={onCancelShift}>
                      {pendingAction === "cancel" ? "Canceling..." : "Cancel shift"}
                    </ActionButton>
                    <ActionButton variant="primary" disabled={isActionPending} onClick={onStartShift}>
                      {pendingAction === "start" ? "Starting..." : "Start shift"}
                    </ActionButton>
                  </>
                ) : null}
                {canEnd ? (
                  <ActionButton variant="danger" disabled={isActionPending} onClick={onEndShift}>
                    {pendingAction === "end" ? "Ending..." : "End shift"}
                  </ActionButton>
                ) : null}
              </div>
            </div>

            {actionError ? (
              <p className="mt-4 rounded-lg border border-red-400/24 bg-red-400/10 px-4 py-3 text-sm text-red-100" aria-live="polite">
                {actionError}
              </p>
            ) : null}
            {actionNotice ? (
              <p className="mt-4 rounded-lg border border-emerald-400/24 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100" aria-live="polite">
                {actionNotice}
              </p>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}

function PageFrame({
  roleTitle,
  theme,
  icon,
  label,
  title,
  children,
}: ShiftRolePageBaseProps & {
  icon: "clock" | "map.pin" | "checkmark" | "info.circle";
  label: string;
  title: string;
  children: ReactNode;
}) {
  const styles = getSurfaceClasses(theme);

  return (
    <main className="flex flex-1 items-center px-4 py-10 sm:px-6 lg:px-8">
      <section className="mx-auto w-full max-w-3xl text-center" aria-labelledby="shift-state-title">
        <div className={["mx-auto flex h-16 w-16 items-center justify-center rounded-full border backdrop-blur-xl", styles.icon].join(" ")}>
          <SFSymbol name={icon} className="h-7 w-7" />
        </div>
        <p className="mt-6 text-sm font-semibold uppercase tracking-normal text-action-dark">{label || roleTitle}</p>
        <h1 id="shift-state-title" className={["mt-3 text-4xl font-semibold tracking-normal sm:text-5xl", styles.text].join(" ")}>
          {title}
        </h1>
        {children}
      </section>
    </main>
  );
}

function SecondaryButton({
  theme,
  children,
  onClick,
}: {
  theme: Theme;
  children: ReactNode;
  onClick: () => void;
}) {
  const styles = getSurfaceClasses(theme);

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "inline-flex min-h-11 items-center justify-center rounded-full border px-5 text-[17px] font-normal outline-none transition duration-200 active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2",
        styles.secondary,
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function PrimaryLink({
  href,
  children,
}: {
  href: string | null;
  children: ReactNode;
}) {
  if (!href) {
    return (
      <button
        type="button"
        disabled
        className="inline-flex min-h-11 cursor-not-allowed items-center justify-center rounded-full bg-white/10 px-5 text-[17px] font-normal text-white/42"
      >
        {children}
      </button>
    );
  }

  return (
    <a
      href={href}
      className="inline-flex min-h-11 items-center justify-center rounded-full bg-action px-5 text-[17px] font-normal text-white outline-none transition duration-200 hover:bg-action-focus active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
    >
      {children}
    </a>
  );
}

export function ShiftLoadingPage({ roleTitle, theme, onBack }: ShiftRolePageBaseProps) {
  const styles = getSurfaceClasses(theme);

  return (
    <PageFrame roleTitle={roleTitle} theme={theme} icon="clock" label={roleTitle} title="Checking shift status." onBack={onBack}>
      <p className={["mx-auto mt-4 max-w-2xl text-[17px] leading-7", styles.muted].join(" ")}>
        Loading current shift and account access from the NET Shifts backend.
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-action border-t-transparent" aria-hidden="true" />
        <SecondaryButton theme={theme} onClick={onBack}>
          Back to roles
        </SecondaryButton>
      </div>
    </PageFrame>
  );
}

export function ShiftServiceErrorPage({
  roleTitle,
  theme,
  message,
  onBack,
  onRetry,
}: ShiftRolePageBaseProps & {
  message: string;
  onRetry: () => void;
}) {
  const styles = getSurfaceClasses(theme);

  return (
    <PageFrame roleTitle={roleTitle} theme={theme} icon="info.circle" label={roleTitle} title="Shift service unavailable." onBack={onBack}>
      <p className={["mx-auto mt-4 max-w-2xl text-[17px] leading-7", styles.muted].join(" ")}>{message}</p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <SecondaryButton theme={theme} onClick={onBack}>
          Back to roles
        </SecondaryButton>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-action px-5 text-[17px] font-normal text-white outline-none transition duration-200 hover:bg-action-focus active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
        >
          Retry
        </button>
      </div>
    </PageFrame>
  );
}

export function JoinShiftPromptPage({
  roleTitle,
  theme,
  currentShift,
  hubDeepLink,
  liveState,
  activeServer,
  isRefreshing,
  canManageShifts = false,
  pendingAction,
  actionError,
  onBack,
  onRefresh,
  onEndShift,
}: ShiftRolePageBaseProps & {
  currentShift: CurrentShift;
  hubDeepLink: string | null;
  liveState?: ShiftLiveState | null;
  activeServer?: ShiftServerState | null;
  isRefreshing: boolean;
  canManageShifts?: boolean;
  pendingAction?: "cancel" | "start" | "end" | null;
  actionError?: string | null;
  onRefresh: () => void;
  onEndShift?: () => void;
}) {
  const styles = getSurfaceClasses(theme);
  const normalizedStatus = currentShift.status.toLowerCase();
  const canEndShift =
    canManageShifts && Boolean(onEndShift) && (normalizedStatus === "starting" || normalizedStatus === "active");
  const isEndingShift = pendingAction === "end";

  return (
    <PageFrame roleTitle={roleTitle} theme={theme} icon="map.pin" label={roleTitle} title="Join the active shift server." onBack={onBack}>
      <p className={["mx-auto mt-4 max-w-2xl text-[17px] leading-7", styles.muted].join(" ")}>
        Sign in with a complete NET account, link Roblox and Discord, then open the Roblox hub. Role tools unlock after your linked Roblox account is confirmed inside the shift server.
      </p>
      <ShiftSummaryCard shift={currentShift} theme={theme} />
      <LiveStatePanel theme={theme} liveState={liveState} activeServer={activeServer} />
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <SecondaryButton theme={theme} onClick={onBack}>
          Back to roles
        </SecondaryButton>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className={[
            "inline-flex min-h-11 items-center justify-center rounded-full border border-action bg-transparent px-5 text-[17px] font-normal text-action-dark outline-none transition duration-200 hover:bg-action hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-55 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2",
            theme === "light" ? "focus-visible:ring-offset-white" : "focus-visible:ring-offset-black",
          ].join(" ")}
        >
          {isRefreshing ? "Checking..." : "Check status"}
        </button>
        <PrimaryLink href={hubDeepLink}>Open Roblox hub</PrimaryLink>
        {canEndShift ? (
          <ActionButton variant="danger" disabled={Boolean(pendingAction)} onClick={onEndShift!}>
            {isEndingShift ? "Ending..." : "End shift"}
          </ActionButton>
        ) : null}
      </div>
      {canEndShift ? (
        <p className={["mx-auto mt-4 max-w-2xl text-sm leading-6", styles.muted].join(" ")}>
          Ending the shift stops hub routing and marks the active Roblox server closed for this shift.
        </p>
      ) : null}
      {actionError ? (
        <p className="mx-auto mt-4 max-w-2xl rounded-lg border border-red-400/24 bg-red-400/10 px-4 py-3 text-sm text-red-100" aria-live="polite">
          {actionError}
        </p>
      ) : null}
    </PageFrame>
  );
}

export function ConfirmedRolePlaceholderPage({
  roleTitle,
  theme,
  currentShift,
  liveState,
  activePresence,
  onBack,
}: ShiftRolePageBaseProps & {
  currentShift: CurrentShift;
  liveState?: ShiftLiveState | null;
  activePresence?: ShiftPlayerPresence | null;
}) {
  const styles = getSurfaceClasses(theme);
  const isBusOperator = roleTitle === "Bus Operator";

  return (
    <PageFrame roleTitle={roleTitle} theme={theme} icon="checkmark" label={roleTitle} title={isBusOperator ? "Your shift schedule" : `${roleTitle} dashboard coming soon.`} onBack={onBack}>
      <p className={["mx-auto mt-4 max-w-2xl text-[17px] leading-7", styles.muted].join(" ")}>
        {isBusOperator
          ? "Follow your assigned block, live timepoints, advisory holds, and completed trips. Dispatch controls remain supervisor-only."
          : "Role dashboard coming soon. You are confirmed inside the active shift server."}
      </p>
      <ShiftSummaryCard shift={currentShift} theme={theme} />
      <LiveStatePanel theme={theme} liveState={liveState} activePresence={activePresence} />
      {isBusOperator ? <OperatorTimetablePanel theme={theme} /> : null}
      <div className="mt-8 flex justify-center">
        <SecondaryButton theme={theme} onClick={onBack}>
          Back to roles
        </SecondaryButton>
      </div>
    </PageFrame>
  );
}
