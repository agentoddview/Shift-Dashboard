import type { ReactNode } from "react";
import { Footer } from "./Footer";

type DashboardShellProps = {
  children: ReactNode;
};

export function DashboardShell({ children }: DashboardShellProps) {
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
          <div className="hidden items-center gap-3 text-sm text-white/64 sm:flex">
            <span className="inline-flex h-2 w-2 rounded-full bg-signal-green" aria-hidden="true" />
            <span>Network online</span>
          </div>
        </div>
      </header>
      {children}
      <Footer />
    </div>
  );
}
