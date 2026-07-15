import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import {
  Bell,
  LayoutPanelLeft,
  LogOut,
  Map,
  MoonStar,
  UserCircle2,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AccountUser } from "../auth";
import type { ShiftDispatchEvent } from "../shifts";
import "./SettingsOverlay.css";

export type DispatchNotificationCategory = ShiftDispatchEvent["category"];
export type DispatchNotificationPreferences = Record<
  DispatchNotificationCategory,
  boolean
>;

export type DispatchMapDotSize = "small" | "medium" | "large";

export type DispatchMapPreferences = {
  dotSize: DispatchMapDotSize;
  showStops: boolean;
  zoomToCursor: boolean;
};

export const DISPATCH_MAP_PREFERENCES_EVENT =
  "net-dashboard-map-preferences-changed";

const DOT_SIZE_KEY = "net-dashboard.dotSize";
const SHOW_STOPS_KEY = "net-dashboard.showStops";
const ZOOM_TO_CURSOR_KEY = "net-dashboard.zoomToCursor";

export type DispatchSettingsOverlayProps = {
  user: AccountUser;
  theme: "dark" | "light";
  compactLists: boolean;
  notificationsVisible: boolean;
  categories: DispatchNotificationPreferences;
  isLoggingOut?: boolean;
  onClose: () => void;
  onThemeToggle: () => void;
  onCompactChange: (value: boolean) => void;
  onNotificationsChange: (value: boolean) => void;
  onCategoryChange: (
    category: DispatchNotificationCategory,
    value: boolean,
  ) => void;
  onAccountSettings: () => void;
  onLogout: () => Promise<void> | void;
};

function readStoredMapPreferences(): DispatchMapPreferences {
  const defaults: DispatchMapPreferences = {
    dotSize: "medium",
    showStops: true,
    zoomToCursor: true,
  };
  try {
    const dotSize = localStorage.getItem(DOT_SIZE_KEY);
    const showStops = localStorage.getItem(SHOW_STOPS_KEY);
    const zoomToCursor = localStorage.getItem(ZOOM_TO_CURSOR_KEY);
    return {
      dotSize:
        dotSize === "small" || dotSize === "medium" || dotSize === "large"
          ? dotSize
          : defaults.dotSize,
      showStops:
        showStops === "true"
          ? true
          : showStops === "false"
            ? false
            : defaults.showStops,
      zoomToCursor:
        zoomToCursor === "true"
          ? true
          : zoomToCursor === "false"
            ? false
            : defaults.zoomToCursor,
    };
  } catch {
    return defaults;
  }
}

function storeMapPreferences(preferences: DispatchMapPreferences) {
  try {
    localStorage.setItem(DOT_SIZE_KEY, preferences.dotSize);
    localStorage.setItem(SHOW_STOPS_KEY, String(preferences.showStops));
    localStorage.setItem(
      ZOOM_TO_CURSOR_KEY,
      String(preferences.zoomToCursor),
    );
  } catch {
    // Keep the in-memory setting if storage is unavailable.
  }
  window.dispatchEvent(
    new CustomEvent<DispatchMapPreferences>(DISPATCH_MAP_PREFERENCES_EVENT, {
      detail: preferences,
    }),
  );
}

type SettingsSectionId =
  | "general"
  | "notifications"
  | "appearance"
  | "map"
  | "account";

type SettingsSection = {
  id: SettingsSectionId;
  label: string;
  icon: LucideIcon;
  description: string;
};

const sections: SettingsSection[] = [
  {
    id: "general",
    label: "General",
    icon: LayoutPanelLeft,
    description: "Adjust the density of the Lower Mystic player workspace.",
  },
  {
    id: "notifications",
    label: "Notifications",
    icon: Bell,
    description: "Control the live shift-event stack and its categories.",
  },
  {
    id: "appearance",
    label: "Theme",
    icon: MoonStar,
    description: "Choose the shared Shift Dashboard appearance.",
  },
  {
    id: "map",
    label: "Map",
    icon: Map,
    description: "Tune the live Lower Mystic map display and navigation.",
  },
  {
    id: "account",
    label: "Account",
    icon: UserCircle2,
    description: "Review linked accounts and manage this session.",
  },
];

const notificationRows: Array<{
  category: DispatchNotificationCategory;
  title: string;
  description: string;
}> = [
  {
    category: "joins",
    title: "Joins",
    description: "Show players entering the Lower Mystic shift server.",
  },
  {
    category: "leaves",
    title: "Leaves",
    description: "Show players leaving the Lower Mystic shift server.",
  },
  {
    category: "cash",
    title: "Cash updates",
    description: "Show meaningful changes in player cash.",
  },
  {
    category: "bus",
    title: "Bus updates",
    description: "Show bus spawns and bus changes.",
  },
  {
    category: "route",
    title: "Route updates",
    description: "Show route starts, changes, and route clears.",
  },
  {
    category: "stop",
    title: "Stop updates",
    description: "Show stop progression updates while driving.",
  },
  {
    category: "team",
    title: "Team changes",
    description: "Show team, role, and rank movement.",
  },
  {
    category: "other",
    title: "Other",
    description: "Show uncategorized shift-server events.",
  },
];

function Switch({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      className={`settings-overlay__switch${
        checked ? " settings-overlay__switch--on" : ""
      }`}
      aria-label={ariaLabel}
      aria-pressed={checked}
      onClick={() => onChange(!checked)}
    />
  );
}

function AccountCard({
  title,
  subtitle,
  status,
  avatarUrl,
  fallback,
  action,
}: {
  title: string;
  subtitle: string;
  status: string;
  avatarUrl?: string | null;
  fallback: string;
  action: ReactNode;
}) {
  return (
    <div className="settings-overlay__account-card">
      <div className="settings-overlay__account-identity">
        <div className="settings-overlay__account-avatar">
          {avatarUrl ? <img src={avatarUrl} alt="" /> : fallback}
        </div>
        <div className="settings-overlay__account-meta">
          <p className="settings-overlay__account-name">{title}</p>
          <p className="settings-overlay__account-subtitle">{subtitle}</p>
        </div>
      </div>
      <div className="settings-overlay__account-side">
        <p className="settings-overlay__account-status">{status}</p>
        <div className="settings-overlay__account-actions">{action}</div>
      </div>
    </div>
  );
}

export default function DispatchSettingsOverlay({
  user,
  theme,
  compactLists,
  notificationsVisible,
  categories,
  isLoggingOut = false,
  onClose,
  onThemeToggle,
  onCompactChange,
  onNotificationsChange,
  onCategoryChange,
  onAccountSettings,
  onLogout,
}: DispatchSettingsOverlayProps) {
  const [activeSection, setActiveSection] =
    useState<SettingsSectionId>("general");
  const titleId = useId();
  const [mapPreferences, setMapPreferences] = useState(
    readStoredMapPreferences,
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const activeSectionMeta =
    sections.find((section) => section.id === activeSection) ?? sections[0];
  const robloxLinked = Boolean(
    user.robloxUserId ?? user.permissions?.hasRoblox,
  );
  const discordLinked = Boolean(
    user.discord?.id ?? user.permissions?.hasDiscord,
  );
  const robloxName =
    user.displayName || user.username || (robloxLinked ? "Roblox" : "Roblox not linked");
  const robloxHandle = user.username ? `@${user.username}` : "NET Roblox identity";
  const discordName =
    user.discord?.serverDisplayName ||
    user.discord?.globalName ||
    user.discord?.username ||
    "Discord not linked";
  const discordHandle = user.discord?.username
    ? `@${user.discord.username}`
    : "NET Discord identity";
  const accountSummary = useMemo(
    () =>
      [
        robloxLinked ? "Roblox linked" : "Roblox not linked",
        discordLinked ? "Discord linked" : "Discord not linked",
      ].join(" · "),
    [discordLinked, robloxLinked],
  );

  const openAccountSettings = () => {
    onClose();
    onAccountSettings();
  };

  const updateMapPreferences = (
    update: Partial<DispatchMapPreferences>,
  ) => {
    setMapPreferences((current) => {
      const next = { ...current, ...update };
      storeMapPreferences(next);
      return next;
    });
  };

  return (
    <div
      className="settings-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        className="settings-overlay__backdrop"
        aria-label="Close settings"
        onClick={onClose}
      />
      <section className="settings-overlay__panel">
        <button
          type="button"
          className="settings-overlay__close"
          onClick={onClose}
          aria-label="Close settings"
        >
          <X size={18} />
        </button>

        <div className="settings-overlay__shell">
          <aside className="settings-overlay__sidebar">
            <div className="settings-overlay__brand">
              <p className="settings-overlay__eyebrow">Shift Dispatch</p>
              <h1 id={titleId} className="settings-overlay__title">
                Settings
              </h1>
              <p className="settings-overlay__subtitle">
                Adjust the single-server workspace, map, alerts, appearance,
                and linked NET account.
              </p>
            </div>

            <nav className="settings-overlay__nav" aria-label="Settings sections">
              {sections.map((section) => {
                const Icon = section.icon;
                const active = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    className={`settings-overlay__nav-item${
                      active ? " settings-overlay__nav-item--active" : ""
                    }`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setActiveSection(section.id)}
                  >
                    <Icon size={16} />
                    <span>{section.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          <div className="settings-overlay__main">
            <header className="settings-overlay__content-header">
              <div>
                <p className="settings-overlay__content-label">
                  {activeSectionMeta.label}
                </p>
                <p className="settings-overlay__content-copy">
                  {activeSectionMeta.description}
                </p>
              </div>
            </header>

            <div className="settings-overlay__content">
              {activeSection === "general" ? (
                <section className="settings-overlay__section">
                  <div className="settings-overlay__section-heading">
                    <h2>Workspace</h2>
                    <p>
                      Keep the singular Lower Mystic server and its player list
                      readable at the density you prefer.
                    </p>
                  </div>
                  <div className="settings-overlay__toggle-row">
                    <div className="settings-overlay__toggle-copy">
                      <strong>Compact player lists</strong>
                      <span>
                        Use denser player rows in Shift Server &amp; Players.
                      </span>
                    </div>
                    <Switch
                      checked={compactLists}
                      onChange={onCompactChange}
                      ariaLabel="Toggle compact player lists"
                    />
                  </div>
                </section>
              ) : null}

              {activeSection === "notifications" ? (
                <section className="settings-overlay__section">
                  <div className="settings-overlay__section-heading">
                    <h2>Live events</h2>
                    <p>
                      Choose which events appear for the active Lower Mystic
                      shift server.
                    </p>
                  </div>
                  <div className="settings-overlay__toggle-row">
                    <div className="settings-overlay__toggle-copy">
                      <strong>Show live-event stack</strong>
                      <span>
                        Keep the bottom-right operational event panel visible.
                      </span>
                    </div>
                    <Switch
                      checked={notificationsVisible}
                      onChange={onNotificationsChange}
                      ariaLabel="Toggle live-event visibility"
                    />
                  </div>

                  <div className="settings-overlay__notification-grid">
                    {notificationRows.map((row) => {
                      const enabled = categories[row.category];
                      return (
                        <button
                          key={row.category}
                          type="button"
                          className={`settings-overlay__chip-toggle${
                            enabled ? " settings-overlay__chip-toggle--on" : ""
                          }`}
                          aria-pressed={enabled}
                          onClick={() =>
                            onCategoryChange(row.category, !enabled)
                          }
                        >
                          <span className="settings-overlay__chip-title">
                            {row.title}
                          </span>
                          <span className="settings-overlay__chip-copy">
                            {row.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              {activeSection === "appearance" ? (
                <section className="settings-overlay__section">
                  <div className="settings-overlay__section-heading">
                    <h2>Appearance</h2>
                    <p>
                      Theme remains shared across Dispatcher and the rest of
                      Shift Dashboard.
                    </p>
                  </div>
                  <div className="settings-overlay__toggle-row">
                    <div className="settings-overlay__toggle-copy">
                      <strong>Dark mode</strong>
                      <span>Use the production operations-map color scheme.</span>
                    </div>
                    <Switch
                      checked={theme === "dark"}
                      onChange={onThemeToggle}
                      ariaLabel="Toggle dark mode"
                    />
                  </div>
                </section>
              ) : null}

              {activeSection === "map" ? (
                <section className="settings-overlay__section">
                  <div className="settings-overlay__section-heading">
                    <h2>Map display</h2>
                    <p>
                      These preferences apply to the live Lower Mystic map.
                    </p>
                  </div>
                  <div className="settings-overlay__toggle-grid">
                    <label className="settings-overlay__toggle-row">
                      <span className="settings-overlay__toggle-copy">
                        <strong>Player marker size</strong>
                        <span>Scale player dots without changing map zoom.</span>
                      </span>
                      <select
                        className="settings-overlay__select"
                        value={mapPreferences.dotSize}
                        onChange={(event) =>
                          updateMapPreferences({
                            dotSize: event.target.value as DispatchMapDotSize,
                          })
                        }
                        aria-label="Player marker size"
                      >
                        <option value="small">Small</option>
                        <option value="medium">Medium</option>
                        <option value="large">Large</option>
                      </select>
                    </label>
                    <div className="settings-overlay__toggle-row">
                      <div className="settings-overlay__toggle-copy">
                        <strong>Stop markers</strong>
                        <span>Show selectable Lower Mystic stops on the map.</span>
                      </div>
                      <Switch
                        checked={mapPreferences.showStops}
                        onChange={(showStops) =>
                          updateMapPreferences({ showStops })
                        }
                        ariaLabel="Toggle stop markers"
                      />
                    </div>
                    <div className="settings-overlay__toggle-row">
                      <div className="settings-overlay__toggle-copy">
                        <strong>Zoom to cursor</strong>
                        <span>Anchor scroll-wheel zoom to the pointer location.</span>
                      </div>
                      <Switch
                        checked={mapPreferences.zoomToCursor}
                        onChange={(zoomToCursor) =>
                          updateMapPreferences({ zoomToCursor })
                        }
                        ariaLabel="Toggle zoom to cursor"
                      />
                    </div>
                  </div>
                </section>
              ) : null}

              {activeSection === "account" ? (
                <section className="settings-overlay__section">
                  <div className="settings-overlay__account-summary">
                    <strong>{accountSummary}</strong>
                    <span>
                      Dispatcher uses the shared NET Roblox and Discord account.
                    </span>
                  </div>

                  <div className="settings-overlay__account-stack">
                    <AccountCard
                      title={robloxName}
                      subtitle={robloxHandle}
                      status={robloxLinked ? "Linked" : "Not linked"}
                      avatarUrl={user.avatarUrl}
                      fallback={(robloxName.charAt(0) || "?").toUpperCase()}
                      action={
                        <button
                          type="button"
                          className={`settings-overlay__button${
                            robloxLinked ? "" : " settings-overlay__button--primary"
                          }`}
                          onClick={openAccountSettings}
                        >
                          {robloxLinked ? "Manage" : "Link Roblox"}
                        </button>
                      }
                    />

                    <AccountCard
                      title={discordName}
                      subtitle={discordHandle}
                      status={discordLinked ? "Linked" : "Not linked"}
                      avatarUrl={user.discord?.avatarUrl}
                      fallback={(discordName.charAt(0) || "?").toUpperCase()}
                      action={
                        <button
                          type="button"
                          className={`settings-overlay__button${
                            discordLinked ? "" : " settings-overlay__button--primary"
                          }`}
                          onClick={openAccountSettings}
                        >
                          {discordLinked ? "Manage" : "Link Discord"}
                        </button>
                      }
                    />
                  </div>

                  <div className="settings-overlay__session-actions">
                    <div className="settings-overlay__session-card">
                      <div className="settings-overlay__session-copy">
                        <LogOut size={16} />
                        <div>
                          <strong>Session</strong>
                          <span>Sign out of the current NET account.</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="settings-overlay__button settings-overlay__button--danger"
                        disabled={isLoggingOut}
                        onClick={() => void onLogout()}
                      >
                        {isLoggingOut ? "Logging out..." : "Log out"}
                      </button>
                    </div>
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
