import type { AccountUser } from "../auth";
import { getLoginUrl } from "../auth";

type AccountSetupProps = {
  user: AccountUser | null;
  error: string | null;
  isRetrying: boolean;
  onRetry: () => void;
};

function AccountStatusRow({
  label,
  value,
  complete,
}: {
  label: string;
  value: string;
  complete: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3">
      <div>
        <p className="text-sm font-semibold text-white">{label}</p>
        <p className="mt-1 text-sm text-white/58">{value}</p>
      </div>
      <span
        className={[
          "inline-flex min-h-8 items-center rounded-full px-3 text-xs font-semibold uppercase tracking-normal",
          complete ? "bg-signal-green/16 text-signal-green" : "bg-white/10 text-white/68",
        ].join(" ")}
      >
        {complete ? "Linked" : "Required"}
      </span>
    </div>
  );
}

export function AccountSetup({ user, error, isRetrying, onRetry }: AccountSetupProps) {
  const hasRoblox = Boolean(user?.robloxUserId ?? user?.permissions?.hasRoblox);
  const hasDiscord = Boolean(user?.discord?.id ?? user?.permissions?.hasDiscord);
  const robloxName = user?.displayName || user?.username || "Connect Roblox account";
  const discordName =
    user?.discord?.serverDisplayName ||
    user?.discord?.globalName ||
    user?.discord?.username ||
    "Connect Discord account";

  return (
    <main className="flex flex-1 items-center px-4 py-10 sm:px-6 lg:px-8">
      <section className="mx-auto grid w-full max-w-5xl gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <div>
          <p className="text-sm font-semibold uppercase tracking-normal text-action-dark">NET account required</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-normal text-white sm:text-5xl">
            Sign in to open the shift dashboard
          </h1>
          <p className="mt-4 max-w-2xl text-[17px] leading-7 text-white/68">
            Use the same account system as the public dashboard. Private shift access only checks that Roblox and Discord are linked.
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-black/42 p-5 backdrop-blur-xl sm:p-6">
          <div className="space-y-3">
            <AccountStatusRow label="Roblox" value={robloxName} complete={hasRoblox} />
            <AccountStatusRow label="Discord" value={discordName} complete={hasDiscord} />
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <a
              href={getLoginUrl("roblox")}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-action px-5 text-[17px] font-normal text-white outline-none transition duration-200 hover:bg-action-focus active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              Continue with Roblox
            </a>
            <a
              href={getLoginUrl("discord")}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-action bg-transparent px-5 text-[17px] font-normal text-action-dark outline-none transition duration-200 hover:bg-action hover:text-white active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              Continue with Discord
            </a>
          </div>

          {error ? (
            <div className="mt-5 rounded-lg border border-signal-amber/30 bg-signal-amber/10 p-4">
              <p className="text-sm text-white/78">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                disabled={isRetrying}
                className="mt-3 inline-flex min-h-10 items-center rounded-full bg-white/88 px-4 text-sm font-semibold text-ink outline-none transition duration-200 hover:bg-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                {isRetrying ? "Checking..." : "Check again"}
              </button>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
