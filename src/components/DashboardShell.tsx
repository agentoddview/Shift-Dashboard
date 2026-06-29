import type { ReactNode } from "react";
import type { AccountUser } from "../auth";
import { Footer } from "./Footer";

type DashboardShellProps = {
  children: ReactNode;
  user?: AccountUser;
  onLogout?: () => Promise<void>;
  isLoggingOut?: boolean;
};

export function DashboardShell({ children, user, onLogout, isLoggingOut = false }: DashboardShellProps) {
  const accountName =
    user?.displayName ||
    user?.username ||
    user?.discord?.serverDisplayName ||
    user?.discord?.globalName ||
    "Signed in";

  return (
    <div className="flex min-h-screen flex-col bg-[#070b14] text-white">
      <header className="border-b border-white/10 bg-black/72 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a
            href="#role-selection-title"
            className="rounded-full text-sm font-semibold tracking-normal text-white outline-none transition-colors duration-200 hover:text-action-dark focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
          >
            Shift Dashboard
          </a>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-3 text-sm text-white/64 md:flex">
              <span className="inline-flex h-2 w-2 rounded-full bg-signal-green" aria-hidden="true" />
              <span>Network online</span>
            </div>
            {user && onLogout ? (
              <div className="flex items-center gap-3">
                <span className="hidden max-w-40 truncate text-sm text-white/70 sm:inline">{accountName}</span>
                <button
                  type="button"
                  onClick={onLogout}
                  disabled={isLoggingOut}
                  className="inline-flex min-h-10 items-center rounded-full border border-white/14 bg-white/8 px-4 text-sm font-semibold text-white outline-none transition duration-200 hover:border-white/24 hover:bg-white/12 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                >
                  {isLoggingOut ? "Signing out" : "Logout"}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>
      {children}
      <Footer />
    </div>
  );
}
