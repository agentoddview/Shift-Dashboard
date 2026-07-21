import type { AccountUser } from "../auth";
import { getLoginUrl, hasCompleteAccount } from "../auth";
import { SFSymbol } from "./SFSymbol";

export type AuthDialogMode = "login" | "register";

const AUTH_DIALOG_STORAGE_KEY = "shiftDashboardAuthDialogMode";

type AuthDialogProps = {
  isOpen: boolean;
  mode: AuthDialogMode;
  user: AccountUser | null;
  accountError: string | null;
  isRefreshing: boolean;
  onModeChange: (mode: AuthDialogMode) => void;
  onRefresh: () => Promise<void>;
  onClose: () => void;
  returnToPath?: string;
};

function ConnectionStatus({
  label,
  value,
  complete,
}: {
  label: string;
  value: string;
  complete: boolean;
}) {
  return (
    <div className="flex items-center gap-4 rounded-lg border border-white/10 bg-white/[0.04] p-4">
      <span
        className={[
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition duration-200",
          complete
            ? "border-signal-green/30 bg-signal-green/16 text-signal-green"
            : "border-white/14 bg-white/8 text-white/34",
        ].join(" ")}
        aria-hidden="true"
      >
        <SFSymbol name="checkmark" className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-white">{label}</p>
        <p className="mt-1 truncate text-sm text-white/58">{value}</p>
      </div>
      <span
        className={[
          "rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-normal",
          complete ? "bg-signal-green/16 text-signal-green" : "bg-white/10 text-white/62",
        ].join(" ")}
      >
        {complete ? "Connected" : "Open"}
      </span>
    </div>
  );
}

export function AuthDialog({
  isOpen,
  mode,
  user,
  accountError,
  isRefreshing,
  onModeChange,
  onRefresh,
  onClose,
  returnToPath = "/",
}: AuthDialogProps) {
  if (!isOpen) return null;

  const hasRoblox = Boolean(user?.robloxUserId ?? user?.permissions?.hasRoblox);
  const hasDiscord = Boolean(user?.discord?.id ?? user?.permissions?.hasDiscord);
  const isComplete = hasCompleteAccount(user);
  const robloxName = user?.username || user?.displayName || "Connect Roblox";
  const discordName =
    user?.discord?.serverDisplayName ||
    user?.discord?.globalName ||
    user?.discord?.username ||
    "Connect Discord";

  function rememberDialogMode() {
    window.sessionStorage.setItem(AUTH_DIALOG_STORAGE_KEY, mode);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8" role="dialog" aria-modal="true" aria-labelledby="auth-dialog-title">
      <button className="absolute inset-0 cursor-default bg-black/68 backdrop-blur-sm" type="button" aria-label="Close login" onClick={onClose} />

      <div className="relative w-full max-w-lg overflow-hidden rounded-lg border border-white/10 bg-[#090f1b]/95 text-white shadow-photo backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 id="auth-dialog-title" className="text-xl font-semibold tracking-normal">
            {mode === "login" ? "Login" : "Register"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/8 text-white/70 outline-none transition duration-200 hover:bg-white/12 hover:text-white active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus"
            aria-label="Close"
          >
            <SFSymbol name="xmark" className="h-4 w-4" />
          </button>
        </div>

        {mode === "login" ? (
          <div className="p-5 sm:p-6">
            <p className="text-[17px] leading-7 text-white/72">
              Sign in with either Roblox or Discord to continue. Shift tools unlock after both accounts are connected.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <a
                href={getLoginUrl("roblox", returnToPath)}
                onClick={rememberDialogMode}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-action px-5 text-[17px] font-normal text-white outline-none transition duration-200 hover:bg-action-focus active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                Login with Roblox
              </a>
              <a
                href={getLoginUrl("discord", returnToPath)}
                onClick={rememberDialogMode}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-action bg-transparent px-5 text-[17px] font-normal text-action-dark outline-none transition duration-200 hover:bg-action hover:text-white active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                Login with Discord
              </a>
            </div>

            {accountError ? (
              <p className="mt-5 rounded-lg border border-signal-amber/30 bg-signal-amber/10 p-3 text-sm text-white/78">
                {accountError}
              </p>
            ) : null}

            <div className="mt-6 border-t border-white/10 pt-4 text-center">
              <button
                type="button"
                onClick={() => onModeChange("register")}
                className="rounded-full px-4 py-2 text-sm font-semibold text-action-dark outline-none transition duration-200 hover:bg-white/8 hover:text-white active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus"
              >
                Register
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 sm:p-6">
            <p className="text-[17px] leading-7 text-white/72">
              Connect both your Roblox and Discord accounts. Each item turns green once the account is linked.
            </p>

            <div className="mt-6 space-y-3">
              <ConnectionStatus label="Roblox account" value={robloxName} complete={hasRoblox} />
              <ConnectionStatus label="Discord account" value={discordName} complete={hasDiscord} />
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <a
                href={getLoginUrl("roblox", returnToPath)}
                onClick={rememberDialogMode}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-action px-5 text-[17px] font-normal text-white outline-none transition duration-200 hover:bg-action-focus active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                Connect Roblox
              </a>
              <a
                href={getLoginUrl("discord", returnToPath)}
                onClick={rememberDialogMode}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-action bg-transparent px-5 text-[17px] font-normal text-action-dark outline-none transition duration-200 hover:bg-action hover:text-white active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                Connect Discord
              </a>
            </div>

            {accountError ? (
              <p className="mt-5 rounded-lg border border-signal-amber/30 bg-signal-amber/10 p-3 text-sm text-white/78">
                {accountError}
              </p>
            ) : null}

            <div className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                className="inline-flex min-h-10 items-center justify-center rounded-full border border-white/14 bg-white/8 px-4 text-sm font-semibold text-white outline-none transition duration-200 hover:border-white/24 hover:bg-white/12 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-action-focus"
              >
                {isRefreshing ? "Checking..." : "Check status"}
              </button>
              <button
                type="button"
                onClick={onClose}
                disabled={!isComplete}
                className="inline-flex min-h-10 items-center justify-center rounded-full bg-action px-5 text-sm font-semibold text-white outline-none transition duration-200 hover:bg-action-focus active:scale-95 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/42 focus-visible:ring-2 focus-visible:ring-action-focus"
              >
                Complete
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
