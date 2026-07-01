import { SFSymbol } from "./SFSymbol";

type NoShiftPageProps = {
  roleTitle: string;
  isSupervisor: boolean;
  canScheduleShift?: boolean;
  showSupervisorPermissionNotice?: boolean;
  theme: "dark" | "light";
  onBack: () => void;
  onScheduleShift: () => void;
};

export function NoShiftPage({
  roleTitle,
  isSupervisor,
  canScheduleShift = false,
  showSupervisorPermissionNotice = false,
  theme,
  onBack,
  onScheduleShift,
}: NoShiftPageProps) {
  const isLight = theme === "light";

  return (
    <main className="flex flex-1 items-center px-4 py-10 sm:px-6 lg:px-8">
      <section className="mx-auto w-full max-w-3xl text-center" aria-labelledby="no-shift-title">
        <div
          className={[
            "mx-auto flex h-16 w-16 items-center justify-center rounded-full border backdrop-blur-xl",
            isLight
              ? "border-black/10 bg-white/70 text-action"
              : "border-white/10 bg-white/8 text-action-dark",
          ].join(" ")}
        >
          <SFSymbol name="clock" className="h-7 w-7" />
        </div>

        <p className="mt-6 text-sm font-semibold uppercase tracking-normal text-action-dark">{roleTitle}</p>
        <h1
          id="no-shift-title"
          className={[
            "mt-3 text-4xl font-semibold tracking-normal sm:text-5xl",
            isLight ? "text-ink" : "text-white",
          ].join(" ")}
        >
          No Shift Is Currently Running.
        </h1>
        <p
          className={[
            "mx-auto mt-4 max-w-2xl text-[17px] leading-7",
            isLight ? "text-ink/68" : "text-white/68",
          ].join(" ")}
        >
          Unfortunately, no shift is currently being hosted at the moment. Please join our{" "}
          <a
            href="https://discord.gg/netransit"
            className={[
              "rounded-full text-action-dark outline-none transition duration-200 hover:text-action-focus focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2",
              isLight ? "focus-visible:ring-offset-white" : "focus-visible:ring-offset-black",
            ].join(" ")}
          >
            Discord
          </a>{" "}
          to get invited to upcoming shifts.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onBack}
            className={[
              "inline-flex min-h-11 items-center justify-center rounded-full border px-5 text-[17px] font-normal outline-none transition duration-200 active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2",
              isLight
                ? "border-black/12 bg-white/78 text-ink hover:border-black/20 hover:bg-white focus-visible:ring-offset-white"
                : "border-white/14 bg-white/8 text-white hover:border-white/24 hover:bg-white/12 focus-visible:ring-offset-black",
            ].join(" ")}
          >
            Back to roles
          </button>

          {isSupervisor && canScheduleShift ? (
            <button
              type="button"
              onClick={onScheduleShift}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-action px-5 text-[17px] font-normal text-white outline-none transition duration-200 hover:bg-action-focus active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              Start a shift
            </button>
          ) : null}
        </div>

        {isSupervisor && showSupervisorPermissionNotice ? (
          <p
            className={[
              "mx-auto mt-5 max-w-xl rounded-lg border px-4 py-3 text-sm leading-6",
              isLight
                ? "border-black/10 bg-white/72 text-ink/62"
                : "border-white/10 bg-white/[0.04] text-white/58",
            ].join(" ")}
          >
            Scheduling tools require Discord Supervisor+ permission on a complete NET account.
          </p>
        ) : null}
      </section>
    </main>
  );
}
