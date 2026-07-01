import type { ReactNode } from "react";
import type { CurrentShift } from "../shifts";
import { SFSymbol } from "./SFSymbol";

type Theme = "dark" | "light";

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
            <span key={route} className="rounded-full bg-action px-3 py-1 text-sm font-semibold text-white">
              {route}
            </span>
          ))}
        </div>
      ) : null}
    </div>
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
  isRefreshing,
  onBack,
  onRefresh,
}: ShiftRolePageBaseProps & {
  currentShift: CurrentShift;
  hubDeepLink: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}) {
  const styles = getSurfaceClasses(theme);

  return (
    <PageFrame roleTitle={roleTitle} theme={theme} icon="map.pin" label={roleTitle} title="Join the active shift server." onBack={onBack}>
      <p className={["mx-auto mt-4 max-w-2xl text-[17px] leading-7", styles.muted].join(" ")}>
        Open the Roblox hub and enter the active private shift. Role tools unlock after your linked Roblox account is confirmed inside the shift server.
      </p>
      <ShiftSummaryCard shift={currentShift} theme={theme} />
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
      </div>
    </PageFrame>
  );
}

export function ConfirmedRolePlaceholderPage({
  roleTitle,
  theme,
  currentShift,
  onBack,
}: ShiftRolePageBaseProps & {
  currentShift: CurrentShift;
}) {
  const styles = getSurfaceClasses(theme);

  return (
    <PageFrame roleTitle={roleTitle} theme={theme} icon="checkmark" label={roleTitle} title={`${roleTitle} dashboard coming soon.`} onBack={onBack}>
      <p className={["mx-auto mt-4 max-w-2xl text-[17px] leading-7", styles.muted].join(" ")}>
        Role dashboard coming soon. You are confirmed inside the active shift server.
      </p>
      <ShiftSummaryCard shift={currentShift} theme={theme} />
      <div className="mt-8 flex justify-center">
        <SecondaryButton theme={theme} onClick={onBack}>
          Back to roles
        </SecondaryButton>
      </div>
    </PageFrame>
  );
}
