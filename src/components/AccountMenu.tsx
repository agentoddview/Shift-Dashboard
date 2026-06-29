import { useEffect, useRef, useState } from "react";
import type { AccountUser } from "../auth";
import { SFSymbol } from "./SFSymbol";

type AccountMenuProps = {
  user: AccountUser;
  theme: "dark" | "light";
  isLoggingOut: boolean;
  onThemeToggle: () => void;
  onSettings: () => void;
  onLogout: () => Promise<void>;
};

export function AccountMenu({ user, theme, isLoggingOut, onThemeToggle, onSettings, onLogout }: AccountMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const accountName = user.username || user.displayName || "Roblox account";
  const displayName = user.displayName && user.displayName !== user.username ? user.displayName : null;
  const isLight = theme === "light";

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleLogout() {
    await onLogout();
    setIsOpen(false);
  }

  function handleSettings() {
    onSettings();
    setIsOpen(false);
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className={[
          "inline-flex min-h-11 items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-sm font-semibold outline-none transition duration-200 active:scale-95 focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2",
          isLight
            ? "border-black/10 bg-black/[0.04] text-ink hover:border-black/18 hover:bg-black/[0.07] focus-visible:ring-offset-white"
            : "border-white/14 bg-white/8 text-white hover:border-white/24 hover:bg-white/12 focus-visible:ring-offset-black",
        ].join(" ")}
      >
        <span className={["h-8 w-8 overflow-hidden rounded-full", isLight ? "bg-black/10" : "bg-white/12"].join(" ")}>
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className={["flex h-full w-full items-center justify-center text-xs uppercase", isLight ? "text-ink/70" : "text-white/74"].join(" ")}>
              {accountName.slice(0, 1)}
            </span>
          )}
        </span>
        <span className="hidden max-w-32 truncate sm:inline">{accountName}</span>
        <SFSymbol name="chevron.down" className={["h-3.5 w-3.5", isLight ? "text-ink/54" : "text-white/64"].join(" ")} />
      </button>

      {isOpen ? (
        <div
          role="menu"
          className={[
            "absolute right-0 top-full z-40 mt-2 w-64 rounded-lg border p-2 shadow-photo backdrop-blur-xl",
            isLight ? "border-black/10 bg-white/95 text-ink" : "border-white/10 bg-black/88 text-white",
          ].join(" ")}
        >
          <div className={["border-b px-3 py-3", isLight ? "border-black/10" : "border-white/10"].join(" ")}>
            <p className="truncate text-sm font-semibold">{accountName}</p>
            {displayName ? <p className={["mt-1 truncate text-xs", isLight ? "text-ink/54" : "text-white/54"].join(" ")}>{displayName}</p> : null}
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={onThemeToggle}
            className={[
              "mt-2 flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm outline-none transition duration-200 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-action-focus",
              isLight ? "text-ink/82 hover:bg-black/[0.06] hover:text-ink" : "text-white/82 hover:bg-white/10 hover:text-white",
            ].join(" ")}
          >
            <SFSymbol name={theme === "dark" ? "sun.max" : "moon"} className="h-4 w-4" />
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={handleSettings}
            className={[
              "flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm outline-none transition duration-200 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-action-focus",
              isLight ? "text-ink/82 hover:bg-black/[0.06] hover:text-ink" : "text-white/82 hover:bg-white/10 hover:text-white",
            ].join(" ")}
          >
            <SFSymbol name="gearshape" className="h-4 w-4" />
            Settings
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className={[
              "flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm outline-none transition duration-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-action-focus",
              isLight ? "text-ink/82 hover:bg-black/[0.06] hover:text-ink" : "text-white/82 hover:bg-white/10 hover:text-white",
            ].join(" ")}
          >
            <SFSymbol name="rectangle.portrait.and.arrow.right" className="h-4 w-4" />
            {isLoggingOut ? "Logging out" : "Log out"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
