import React, { useEffect, useMemo, useState } from "react";
import { X, Maximize2, Minimize2 } from "lucide-react";
import type { AccountUser } from "../auth";
import { useTheme } from "../ThemeContext";
import MapHudTopLeft from "./MapHudTopLeft";
import { Avatar } from "./Avatar";
import "./PageShell.css";
import "./MapShell.css";

type MapShellProps = {
  className?: string;
  user: AccountUser;
  title?: string;
  eyebrow?: string;
  showLiveDot?: boolean;
  liveLabel?: string;
  styles?: string;
  serverSelect?: React.ReactNode;
  showServerSelect?: boolean;
  panelModeRow?: React.ReactNode;
  topRightStats: {
    playersOnline: number | string;
    shiftServer: number | string;
    lastUpdated: string;
  };
  drawerTitle?: string;
  drawerOpen: boolean;
  onCloseDrawer?: () => void;
  drawerContent: React.ReactNode;
  floatingBottomRight?: React.ReactNode;
  modalContent?: React.ReactNode;
  onOpenSettings: () => void;
  onBack: () => void;
  onLogout: () => void;
  children: React.ReactNode;
};

const MapShell: React.FC<MapShellProps> = ({
  className,
  user,
  title = "Operations Pulse",
  eyebrow = "Network Dashboard",
  showLiveDot = true,
  liveLabel = "Live",
  styles,
  serverSelect,
  showServerSelect = true,
  panelModeRow,
  topRightStats,
  drawerTitle = "Shift Server & Players",
  drawerOpen,
  onCloseDrawer,
  drawerContent,
  floatingBottomRight,
  modalContent,
  onOpenSettings,
  onBack,
  onLogout,
  children,
}) => {
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileDrawerExpanded, setMobileDrawerExpanded] = useState(false);
  const [mobileMapFullscreen, setMobileMapFullscreen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    setIsMobile(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const avatarSrc = user.avatarUrl;
  const avatarFallback = useMemo(() => user.username?.charAt(0)?.toUpperCase() ?? "?", [user.username]);
  const rootClassName = [
    "map-shell",
    `theme-${theme}`,
    className,
    panelModeRow ? "map-shell--has-panel-mode-row" : "",
    drawerOpen ? "map-shell--drawer-open" : "map-shell--drawer-closed",
    isMobile && !mobileDrawerExpanded ? "map-shell--drawer-collapsed" : "",
    isMobile && mobileMapFullscreen ? "map-shell--mobile-fullscreen" : "",
  ].filter(Boolean).join(" ");

  return (
    <div className={rootClassName}>
      {styles ? <style>{styles}</style> : null}
      <div className="map-shell-map">{children}</div>

      <div className="overlayLayer">
        <div className="map-shell-overlay-layout">
          <div className="page-shell__container map-shell-overlay-container">
            <div className="map-shell-header-grid">
              <div className="map-shell-top-left">
                <MapHudTopLeft title={title} eyebrow={eyebrow} />
              </div>
            </div>

            {panelModeRow ? (
              <div className="map-shell-panel-mode-row map-shell-card">{panelModeRow}</div>
            ) : null}

            <div className="map-shell-content-grid">
              <div className="drawerHost">
                <aside
                  className={`drawerPanel mapDrawer ${drawerOpen ? "drawerPanel--open" : ""}`}
                  onTouchMove={(e) => e.stopPropagation()}
                >
                  <div
                    className="map-shell-drawer-header"
                    onClick={() => { if (isMobile) setMobileDrawerExpanded((v) => !v); }}
                    role={isMobile ? "button" : undefined}
                    tabIndex={isMobile ? 0 : undefined}
                  >
                    <div>
                      <p className="muted small">
                        {isMobile
                          ? mobileDrawerExpanded ? "▼ Tap to collapse" : "▲ Tap to expand"
                          : "Selection"}
                      </p>
                      <h2>{drawerTitle}</h2>
                    </div>
                    {onCloseDrawer ? (
                      <button className="map-shell-close" onClick={(e) => { e.stopPropagation(); onCloseDrawer(); }} aria-label="Close sidebar">
                        <X size={16} />
                      </button>
                    ) : null}
                  </div>
                  <div className="map-shell-drawer-body">
                    {isMobile && showServerSelect && serverSelect ? (
                      <div className="mobile-server-select">
                        <span className="muted small">Server</span>
                        <div className="map-shell-server-select-control">{serverSelect}</div>
                      </div>
                    ) : null}
                    {drawerContent}
                  </div>
                </aside>
              </div>
            </div>

            <div className="topRightStack">
              <div className="topRightHud">
                {!isMobile && showServerSelect && serverSelect ? (
                  <div className="map-shell-server-select map-shell-card">
                    <span>Server</span>
                    <div className="map-shell-server-select-control">
                      {serverSelect}
                    </div>
                  </div>
                ) : null}
                <div className="map-shell-card topRightStatCard">
                  <p className="muted small">Players Online</p>
                  <p className="topRightStatValue">{topRightStats.playersOnline}</p>
                </div>
                <div className="map-shell-card topRightStatCard">
                  <p className="muted small">Shift Server</p>
                  <p className="topRightStatValue">{topRightStats.shiftServer}</p>
                </div>
                <div className="map-shell-card topRightStatCard">
                  <p className="muted small">Last Updated</p>
                  <p className="topRightStatValue">{topRightStats.lastUpdated}</p>
                </div>
                <div className="map-shell-card topRightChipRow">
                  {showLiveDot ? (
                    <div className="status-chip">
                      <span className="dot" />
                      {liveLabel}
                    </div>
                  ) : null}
                  <div className="account-menu">
                    <button
                      className="account-trigger"
                      onClick={() => setMenuOpen((v) => !v)}
                      aria-haspopup="true"
                      aria-expanded={menuOpen}
                    >
                      {avatarSrc ? (
                        <Avatar src={avatarSrc} alt={`${user.username ?? "Account"} avatar`} className="account-avatar" />
                      ) : (
                        <div className="avatar-fallback">{avatarFallback}</div>
                      )}
                      <span className="account-name">{user.username ?? user.displayName ?? "Account"}</span>
                    </button>
                    {menuOpen ? (
                      <div className="account-dropdown">
                        <button className="account-item" onClick={toggleTheme}>
                          {theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                        </button>
                        <button
                          className="account-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenSettings();
                          }}
                        >
                          Settings
                        </button>
                        <button
                          className="account-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onBack();
                          }}
                        >
                          Return to roles
                        </button>
                        <button
                          className="account-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onLogout();
                          }}
                        >
                          Log out
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            {floatingBottomRight ? (
              <div className="bottomRightStack">{floatingBottomRight}</div>
            ) : null}
          </div>
        </div>
      </div>

      {isMobile ? (
        <button
          className="mobile-map-expand-btn"
          onClick={() => {
            setMobileMapFullscreen((v) => {
              if (v) setMobileDrawerExpanded(false);
              return !v;
            });
          }}
          aria-label={mobileMapFullscreen ? "Show UI" : "Expand map"}
        >
          {mobileMapFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
      ) : null}
      {modalContent}
    </div>
  );
};

export default MapShell;
