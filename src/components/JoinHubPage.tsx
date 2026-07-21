import { useCallback, useEffect, useRef, useState } from "react";
import type { AccountUser } from "../auth";
import { SFSymbol } from "./SFSymbol";

type JoinHubPageProps = {
  user: AccountUser | null;
  accountComplete: boolean;
  accountError: string | null;
  hubDeepLink: string | null;
  isLoading: boolean;
  theme: "dark" | "light";
  onSetupAccount: () => void;
  onOpenHub?: (url: string) => void;
};

function ConnectionRow({ label, connected, value, theme }: { label: string; connected: boolean; value: string; theme: "dark" | "light" }) {
  const isLight = theme === "light";
  return (
    <div className={["flex min-h-16 items-center gap-4 border-t px-1 py-4 first:border-t-0", isLight ? "border-black/10" : "border-white/10"].join(" ")}>
      <span
        className={[
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border",
          connected
            ? "border-signal-green/30 bg-signal-green/15 text-signal-green"
            : isLight
              ? "border-black/10 bg-black/[0.04] text-ink/35"
              : "border-white/12 bg-white/[0.05] text-white/35",
        ].join(" ")}
      >
        <SFSymbol name={connected ? "checkmark" : "lock.fill"} className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 text-left">
        <strong className={isLight ? "text-ink" : "text-white"}>{label}</strong>
        <p className={["mt-1 truncate text-sm", isLight ? "text-ink/58" : "text-white/58"].join(" ")}>{value}</p>
      </div>
      <span className={["text-xs font-semibold uppercase", connected ? "text-signal-green" : isLight ? "text-ink/45" : "text-white/45"].join(" ")}>
        {connected ? "Connected" : "Required"}
      </span>
    </div>
  );
}

export function JoinHubPage({
  user,
  accountComplete,
  accountError,
  hubDeepLink,
  isLoading,
  theme,
  onSetupAccount,
  onOpenHub,
}: JoinHubPageProps) {
  const isLight = theme === "light";
  const [isOpening, setIsOpening] = useState(false);
  const promptedForAccount = useRef(false);
  const attemptedDeepLink = useRef<string | null>(null);
  const hasRoblox = Boolean(user?.robloxUserId ?? user?.permissions?.hasRoblox);
  const hasDiscord = Boolean(user?.discord?.id ?? user?.permissions?.hasDiscord);

  const openHub = useCallback(() => {
    if (!hubDeepLink) return;
    setIsOpening(true);
    if (onOpenHub) {
      onOpenHub(hubDeepLink);
      return;
    }
    window.location.assign(hubDeepLink);
  }, [hubDeepLink, onOpenHub]);

  useEffect(() => {
    if (isLoading || accountComplete || promptedForAccount.current) return;
    promptedForAccount.current = true;
    onSetupAccount();
  }, [accountComplete, isLoading, onSetupAccount]);

  useEffect(() => {
    if (isLoading || !accountComplete || !hubDeepLink || attemptedDeepLink.current === hubDeepLink) return;
    attemptedDeepLink.current = hubDeepLink;
    const timer = window.setTimeout(openHub, 350);
    return () => window.clearTimeout(timer);
  }, [accountComplete, hubDeepLink, isLoading, openHub]);

  const title = isLoading
    ? "Checking your NET account."
    : !accountComplete
      ? "Complete your NET account to join."
      : !hubDeepLink
        ? "Shift Hub is temporarily unavailable."
        : "Opening the Shift Hub.";

  return (
    <main className="flex flex-1 items-center px-4 py-10 sm:px-6 lg:px-8">
      <section className="mx-auto w-full max-w-3xl text-center" aria-labelledby="join-hub-title">
        <div
          className={[
            "mx-auto flex h-16 w-16 items-center justify-center rounded-full border backdrop-blur-xl",
            isLight ? "border-black/10 bg-white/80 text-action" : "border-white/10 bg-white/8 text-action-dark",
          ].join(" ")}
        >
          {isLoading || (accountComplete && hubDeepLink) ? (
            <span className="h-7 w-7 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <SFSymbol name={accountComplete ? "info.circle" : "lock.fill"} className="h-7 w-7" />
          )}
        </div>

        <p className="mt-6 text-sm font-semibold uppercase text-action-dark">NET Shift Access</p>
        <h1 id="join-hub-title" className={["mt-3 text-4xl font-semibold tracking-normal sm:text-5xl", isLight ? "text-ink" : "text-white"].join(" ")}>
          {title}
        </h1>
        <p className={["mx-auto mt-4 max-w-2xl text-[17px] leading-7", isLight ? "text-ink/64" : "text-white/64"].join(" ")}>
          {accountComplete
            ? "Your Roblox and Discord accounts are connected. Roblox should open automatically; use the button below if your browser does not launch it."
            : "The Shift Hub verifies both linked identities before routing you into Lower Mystic. Connect Roblox and Discord once, then this link will open the Hub automatically."}
        </p>

        {!isLoading && !accountComplete ? (
          <div className={["mx-auto mt-8 max-w-xl border-y px-4", isLight ? "border-black/10" : "border-white/10"].join(" ")}>
            <ConnectionRow label="Roblox account" connected={hasRoblox} value={user?.displayName || user?.username || "Not connected"} theme={theme} />
            <ConnectionRow label="Discord account" connected={hasDiscord} value={user?.discord?.serverDisplayName || user?.discord?.globalName || user?.discord?.username || "Not connected"} theme={theme} />
          </div>
        ) : null}

        {accountError ? (
          <p className="mx-auto mt-6 max-w-xl rounded-lg border border-signal-amber/30 bg-signal-amber/10 p-3 text-sm text-signal-amber" role="alert">
            {accountError}
          </p>
        ) : null}

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a
            href="/"
            className={[
              "inline-flex min-h-11 items-center justify-center rounded-full border px-5 text-[17px] outline-none transition duration-200 active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2",
              isLight
                ? "border-black/12 bg-white/78 text-ink hover:border-black/20 hover:bg-white focus-visible:ring-offset-white"
                : "border-white/14 bg-white/8 text-white hover:border-white/24 hover:bg-white/12 focus-visible:ring-offset-black",
            ].join(" ")}
          >
            Shift Dashboard
          </a>
          {!isLoading && !accountComplete ? (
            <button
              type="button"
              onClick={onSetupAccount}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-action px-5 text-[17px] text-white outline-none transition duration-200 hover:bg-action-focus active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              Set up NET account
            </button>
          ) : null}
          {!isLoading && accountComplete ? (
            <button
              type="button"
              onClick={openHub}
              disabled={!hubDeepLink}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-action px-5 text-[17px] text-white outline-none transition duration-200 hover:bg-action-focus active:scale-95 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/42 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              {isOpening ? "Open Shift Hub again" : "Open Shift Hub"}
              <SFSymbol name="chevron.right" className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </section>
    </main>
  );
}
