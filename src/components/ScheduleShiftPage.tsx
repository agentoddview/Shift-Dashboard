import { useMemo, useState, type ReactNode } from "react";
import { scheduleGames, scheduleTimezones } from "../data/schedule";
import { SFSymbol } from "./SFSymbol";

type ScheduleShiftPageProps = {
  theme: "dark" | "light";
  onCancel: () => void;
};

type IconName = Parameters<typeof SFSymbol>[0]["name"];

function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
}

function SectionHeader({
  icon,
  label,
  title,
  children,
}: {
  icon: IconName;
  label: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action/14 text-action-dark">
        <SFSymbol name={icon} className="h-4 w-4" />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-normal text-action-dark">{label}</p>
        <h2 className="mt-1 text-xl font-semibold tracking-normal text-white">{title}</h2>
        {children ? <p className="mt-2 text-sm leading-6 text-white/58">{children}</p> : null}
      </div>
    </div>
  );
}

function FormField({
  icon,
  label,
  children,
}: {
  icon: IconName;
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-white/82">
        <SFSymbol name={icon} className="h-4 w-4 text-action-dark" />
        {label}
      </span>
      {children}
    </label>
  );
}

const inputClassName =
  "min-h-11 w-full rounded-lg border border-white/10 bg-white/[0.04] px-4 text-[17px] text-white outline-none transition duration-200 placeholder:text-white/34 hover:border-white/18 focus:border-action focus:ring-2 focus:ring-action/25";

export function ScheduleShiftPage({ theme, onCancel }: ScheduleShiftPageProps) {
  const [selectedGameId, setSelectedGameId] = useState(scheduleGames[0].id);
  const selectedGame = useMemo(
    () => scheduleGames.find((game) => game.id === selectedGameId) ?? scheduleGames[0],
    [selectedGameId],
  );
  const [selectedRoutes, setSelectedRoutes] = useState<string[]>([scheduleGames[0].routes[0]]);
  const [date, setDate] = useState(todayInputValue);
  const [time, setTime] = useState("19:00");
  const [timezone, setTimezone] = useState("America/New_York");
  const [notes, setNotes] = useState("");
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const isLight = theme === "light";

  function handleGameChange(gameId: (typeof scheduleGames)[number]["id"]) {
    const nextGame = scheduleGames.find((game) => game.id === gameId) ?? scheduleGames[0];
    setSelectedGameId(gameId);
    setSelectedRoutes([nextGame.routes[0]]);
    setActionNotice(null);
  }

  function toggleRoute(route: string) {
    setSelectedRoutes((currentRoutes) =>
      currentRoutes.includes(route)
        ? currentRoutes.filter((currentRoute) => currentRoute !== route)
        : [...currentRoutes, route],
    );
    setActionNotice(null);
  }

  function showDesignOnlyNotice(action: "Vote" | "Schedule") {
    setActionNotice(`${action} is design-only for now. No shift was created.`);
  }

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
              Choose a game, routes, time, and notes for an upcoming private server shift.
            </p>
          </div>
          <div className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-white/62">
            Design preview only
          </div>
        </div>

        <div className="rounded-lg border border-white/10 bg-black/36 backdrop-blur-xl">
          <div className="grid gap-0 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="border-b border-white/10 p-5 sm:p-6 lg:border-b-0 lg:border-r">
              <SectionHeader icon="map.pin" label="Game selection" title="Select the service area">
                Routes update immediately after the selected game changes.
              </SectionHeader>

              <div className="mt-5 grid gap-3">
                {scheduleGames.map((game) => {
                  const selected = game.id === selectedGameId;

                  return (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => handleGameChange(game.id)}
                      className={[
                        "rounded-lg border p-4 text-left outline-none transition duration-200 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-action-focus",
                        selected
                          ? "border-action bg-action/12 text-white"
                          : "border-white/10 bg-white/[0.04] text-white hover:border-white/20 hover:bg-white/[0.06]",
                      ].join(" ")}
                    >
                      <span className="flex items-center justify-between gap-4">
                        <span className="text-[17px] font-semibold">{game.name}</span>
                        <span
                          className={[
                            "rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-normal",
                            selected ? "bg-action text-white" : "bg-white/10 text-white/58",
                          ].join(" ")}
                        >
                          {selected ? "Selected" : `${game.routes.length} routes`}
                        </span>
                      </span>
                      <span className="mt-2 block text-sm leading-6 text-white/58">{game.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <SectionHeader icon="calendar" label="Shift timing" title="Set date, time, and timezone">
                Timezone is shown explicitly so scheduling is clear for every operator.
              </SectionHeader>

              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <FormField icon="calendar" label="Day">
                  <input className={inputClassName} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
                </FormField>
                <FormField icon="clock" label="Time">
                  <input className={inputClassName} type="time" value={time} onChange={(event) => setTime(event.target.value)} />
                </FormField>
                <FormField icon="globe" label="Timezone">
                  <select className={inputClassName} value={timezone} onChange={(event) => setTimezone(event.target.value)}>
                    {scheduleTimezones.map((timeZone) => (
                      <option key={timeZone.value} value={timeZone.value}>
                        {timeZone.label}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="mt-7">
                <SectionHeader icon="route" label="Route selection" title={`${selectedGame.name} routes`}>
                  Select one or more routes for the shift plan.
                </SectionHeader>

                <div className="mt-5 flex flex-wrap gap-2">
                  {selectedGame.routes.map((route) => {
                    const selected = selectedRoutes.includes(route);

                    return (
                      <button
                        key={route}
                        type="button"
                        onClick={() => toggleRoute(route)}
                        className={[
                          "inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold outline-none transition duration-200 active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus",
                          selected
                            ? "border-action bg-action text-white"
                            : "border-white/12 bg-white/[0.04] text-white/74 hover:border-white/22 hover:bg-white/[0.07]",
                        ].join(" ")}
                        aria-pressed={selected}
                      >
                        {route}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-sm text-white/44">
                  {selectedRoutes.length > 0 ? `${selectedRoutes.length} route${selectedRoutes.length === 1 ? "" : "s"} selected.` : "No routes selected yet."}
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-white/10 p-5 sm:p-6">
            <SectionHeader icon="note.text" label="Notes" title="Add shift context">
              Optional details for operators, dispatchers, or supervisors.
            </SectionHeader>

            <textarea
              className={`${inputClassName} mt-5 min-h-32 resize-y py-3 leading-7`}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Add details for operators, dispatchers, or supervisors..."
            />
          </div>

          <div className="flex flex-col gap-3 border-t border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/14 bg-white/8 px-5 text-[17px] font-normal text-white outline-none transition duration-200 hover:border-white/24 hover:bg-white/12 active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              Cancel
            </button>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              {actionNotice ? <p className="text-sm text-white/58">{actionNotice}</p> : null}
              <button
                type="button"
                onClick={() => showDesignOnlyNotice("Vote")}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-action bg-transparent px-5 text-[17px] font-normal text-action-dark outline-none transition duration-200 hover:bg-action hover:text-white active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                Vote
              </button>
              <button
                type="button"
                onClick={() => showDesignOnlyNotice("Schedule")}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-action px-5 text-[17px] font-normal text-white outline-none transition duration-200 hover:bg-action-focus active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                Schedule
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
