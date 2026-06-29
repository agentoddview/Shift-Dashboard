import type { ReactNode } from "react";
import type { AccountUser } from "../auth";
import { AccountMenu } from "./AccountMenu";
import { Footer } from "./Footer";

type DashboardShellProps = {
  children: ReactNode;
  user?: AccountUser | null;
  onLogout?: () => Promise<void>;
  isLoggingOut?: boolean;
  theme: "dark" | "light";
  onThemeToggle: () => void;
  onAccountSettings: () => void;
};

export function DashboardShell({
  children,
  user,
  onLogout,
  isLoggingOut = false,
  theme,
  onThemeToggle,
  onAccountSettings,
}: DashboardShellProps) {
  const isLight = theme === "light";

  return (
    <div className={["flex min-h-screen flex-col transition-colors duration-200", isLight ? "bg-parchment text-ink" : "bg-[#070b14] text-white"].join(" ")}>
      <header className={["border-b backdrop-blur-xl transition-colors duration-200", isLight ? "border-black/10 bg-white/82" : "border-white/10 bg-black/72"].join(" ")}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a
            href="#role-selection-title"
            className={[
              "rounded-full text-sm font-semibold tracking-normal outline-none transition-colors duration-200 hover:text-action-dark focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2",
              isLight ? "text-ink focus-visible:ring-offset-white" : "text-white focus-visible:ring-offset-black",
            ].join(" ")}
          >
            Shift Dashboard
          </a>
          <div className="flex items-center gap-3">
            <div className={["hidden items-center gap-3 text-sm md:flex", isLight ? "text-ink/64" : "text-white/64"].join(" ")}>
              <span className="inline-flex h-2 w-2 rounded-full bg-signal-green" aria-hidden="true" />
              <span>Network online</span>
            </div>
            {user && onLogout ? (
              <AccountMenu
                user={user}
                theme={theme}
                isLoggingOut={isLoggingOut}
                onThemeToggle={onThemeToggle}
                onSettings={onAccountSettings}
                onLogout={onLogout}
              />
            ) : null}
          </div>
        </div>
      </header>
      {children}
      <Footer theme={theme} />
    </div>
  );
}
