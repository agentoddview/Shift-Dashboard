import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";
import { hasCompleteAccount } from "./auth";
import { AccountGate } from "./components/AccountGate";
import { AuthDialog, type AuthDialogMode } from "./components/AuthDialog";
import { DashboardShell } from "./components/DashboardShell";
import { NoShiftPage } from "./components/NoShiftPage";
import { RoleCard } from "./components/RoleCard";
import { ScheduleShiftFlow, type ScheduleSubmitMode } from "./components/ScheduleShiftFlow";
import {
  CurrentShiftSummaryPage,
  ShiftLoadingPage,
  ShiftServiceErrorPage,
} from "./components/ShiftRoleStatePages";
import { roles } from "./data/roles";
import { createScheduleGamesFromConfig } from "./data/schedule";
import {
  announceShift,
  cancelShift,
  createShift,
  endShift,
  getCurrentShift,
  getMyShiftStatus,
  getShiftConfig,
  startShift,
  ShiftApiError,
  type CurrentShift,
  type MyShiftStatus,
  type ShiftPayload,
  type ShiftConfig,
} from "./shifts";

const AUTH_DIALOG_STORAGE_KEY = "shiftDashboardAuthDialogMode";
type Role = (typeof roles)[number];

function findRoleFromHash() {
  return roles.find((role) => role.href === window.location.hash) ?? null;
}

export default function App() {
  const [authDialogMode, setAuthDialogMode] = useState<AuthDialogMode>("login");
  const [isAuthDialogOpen, setIsAuthDialogOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(() => findRoleFromHash());
  const [isSchedulingShift, setIsSchedulingShift] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [shiftConfig, setShiftConfig] = useState<ShiftConfig | null>(null);
  const [currentShift, setCurrentShift] = useState<CurrentShift | null>(null);
  const [myShiftStatus, setMyShiftStatus] = useState<MyShiftStatus | null>(null);
  const [isShiftLoading, setIsShiftLoading] = useState(true);
  const [isRefreshingShift, setIsRefreshingShift] = useState(false);
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [pendingShiftAction, setPendingShiftAction] = useState<"announce" | "cancel" | "start" | "end" | null>(null);
  const [shiftActionNotice, setShiftActionNotice] = useState<string | null>(null);
  const [shiftActionError, setShiftActionError] = useState<string | null>(null);
  const scheduleFlowGames = useMemo(() => createScheduleGamesFromConfig(shiftConfig?.games), [shiftConfig?.games]);

  const loadShiftState = useCallback(async (refreshOnly = false) => {
    if (refreshOnly) {
      setIsRefreshingShift(true);
    } else {
      setIsShiftLoading(true);
    }

    setShiftError(null);

    try {
      const [config, current, status] = await Promise.all([
        getShiftConfig(),
        getCurrentShift(),
        getMyShiftStatus(),
      ]);

      setShiftConfig(config);
      setCurrentShift(status.currentShift ?? status.nextScheduledShift ?? current.shift ?? null);
      setMyShiftStatus(status);
    } catch (error) {
      setShiftError(error instanceof Error ? error.message : "Shift service could not be reached.");
    } finally {
      setIsShiftLoading(false);
      setIsRefreshingShift(false);
    }
  }, []);

  useEffect(() => {
    const storedMode = window.sessionStorage.getItem(AUTH_DIALOG_STORAGE_KEY);
    if (storedMode === "login" || storedMode === "register") {
      setAuthDialogMode(storedMode);
      setIsAuthDialogOpen(true);
      window.sessionStorage.removeItem(AUTH_DIALOG_STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    void loadShiftState();
  }, [loadShiftState]);

  useEffect(() => {
    function syncSelectedRoleFromLocation() {
      setSelectedRole(findRoleFromHash());
      if (window.location.hash !== "#schedule-shift") {
        setIsSchedulingShift(false);
      }
    }

    window.addEventListener("hashchange", syncSelectedRoleFromLocation);
    window.addEventListener("popstate", syncSelectedRoleFromLocation);

    return () => {
      window.removeEventListener("hashchange", syncSelectedRoleFromLocation);
      window.removeEventListener("popstate", syncSelectedRoleFromLocation);
    };
  }, []);

  return (
    <AccountGate>
      {({
        user,
        accountError,
        isRefreshingAccount,
        isLoggingOut,
        onRefreshAccount,
        onLogout,
      }) => {
        const accountComplete = myShiftStatus ? myShiftStatus.canAccessShifts : hasCompleteAccount(user);
        const accountMenuUser = user?.robloxUserId ? user : null;
        const selectedCurrentShift = myShiftStatus?.currentShift ?? myShiftStatus?.nextScheduledShift ?? currentShift;
        const canManageShifts = Boolean(myShiftStatus?.canManageShifts);
        const isSupervisorRole = selectedRole?.title === "Supervisor";
        const hasCurrentShift = Boolean(selectedCurrentShift);
        const hubDeepLink = shiftConfig?.hubDeepLink ?? null;

        function handleRoleClick(event: MouseEvent<HTMLAnchorElement>, role: Role) {
          event.preventDefault();

          if (accountComplete) {
            setSelectedRole(role);
            setIsSchedulingShift(false);
            setShiftActionNotice(null);
            setShiftActionError(null);
            window.history.pushState(null, "", role.href);
            return;
          }

          setAuthDialogMode("login");
          setIsAuthDialogOpen(true);
        }

        async function handleRefreshAccountAndShift() {
          await onRefreshAccount();
          await loadShiftState(true);
        }

        async function handleLogoutAndShift() {
          await onLogout();
          await loadShiftState(true);
          setSelectedRole(null);
          setIsSchedulingShift(false);
          setShiftActionNotice(null);
          setShiftActionError(null);
          window.history.pushState(null, "", "#role-selection-title");
        }

        function handleAccountSettings() {
          setAuthDialogMode("register");
          setIsAuthDialogOpen(true);
        }

        function handleBackToRoles() {
          setSelectedRole(null);
          setIsSchedulingShift(false);
          setShiftActionNotice(null);
          setShiftActionError(null);
          window.history.pushState(null, "", "#role-selection-title");
        }

        function handleOpenScheduleShift() {
          if (!canManageShifts) return;
          setShiftActionNotice(null);
          setShiftActionError(null);
          setIsSchedulingShift(true);
          window.history.pushState(null, "", "#schedule-shift");
        }

        function handleCancelScheduleShift() {
          setIsSchedulingShift(false);
          window.history.pushState(null, "", selectedRole?.href ?? "#supervisor");
        }

        async function handleSubmitShift(payload: ShiftPayload, _mode: ScheduleSubmitMode) {
          await createShift(payload);
        }

        async function handleScheduleSuccess(mode: ScheduleSubmitMode) {
          setShiftActionError(null);
          setShiftActionNotice(
            mode === "vote"
              ? "Shift vote created. Discord vote collection will be connected in a later phase."
              : "Shift scheduled.",
          );
          await loadShiftState(true);
          setIsSchedulingShift(false);
          window.history.pushState(null, "", selectedRole?.href ?? "#supervisor");
        }

        function handleEditShift() {
          setShiftActionError(null);
          setShiftActionNotice("Edit shift is coming soon. No backend request was sent.");
        }

        function getShiftActionError(error: unknown) {
          if (error instanceof ShiftApiError && error.status === 401) {
            setAuthDialogMode("login");
            setIsAuthDialogOpen(true);
          }

          return error instanceof Error ? error.message : "The shift could not be updated. Try again.";
        }

        async function runShiftAction(action: "announce" | "cancel" | "start" | "end") {
          if (!selectedCurrentShift || pendingShiftAction) {
            return;
          }

          const copy = {
            announce: {
              confirm: "Queue this shift announcement for Discord?",
              success: "Discord announcement queued.",
              run: async (id: string) => {
                const result = await announceShift(id);
                return result.shift;
              },
            },
            cancel: {
              confirm: "Cancel this scheduled shift?",
              success: "Shift canceled.",
              run: cancelShift,
            },
            start: {
              confirm: "Start this shift now?",
              success: "Shift started.",
              run: startShift,
            },
            end: {
              confirm: "End this active shift?",
              success: "Shift ended.",
              run: endShift,
            },
          }[action];

          if (!window.confirm(copy.confirm)) {
            return;
          }

          setPendingShiftAction(action);
          setShiftActionNotice(null);
          setShiftActionError(null);

          try {
            await copy.run(selectedCurrentShift.id);
            setShiftActionNotice(copy.success);
            await loadShiftState(true);
          } catch (error) {
            setShiftActionError(getShiftActionError(error));
          } finally {
            setPendingShiftAction(null);
          }
        }

        const showSchedulePage =
          accountComplete &&
          canManageShifts &&
          isSupervisorRole &&
          isSchedulingShift &&
          !hasCurrentShift &&
          !shiftError;
        const showShiftLoadingPage = Boolean(selectedRole && accountComplete && isShiftLoading && !shiftError);
        const showShiftErrorPage = Boolean(selectedRole && accountComplete && shiftError);
        const showNoShiftPage =
          Boolean(selectedRole && accountComplete && !hasCurrentShift && !isShiftLoading && !shiftError);
        const showCurrentShiftPage =
          Boolean(selectedRole && accountComplete && selectedCurrentShift && !isShiftLoading && !shiftError);
        const shiftHostName =
          user?.displayName ||
          user?.username ||
          user?.discord?.serverDisplayName ||
          user?.discord?.globalName ||
          user?.discord?.username ||
          "Shift Supervisor";
        const shiftHostAvatarUrl = user?.discord?.avatarUrl ?? null;

        return (
          <DashboardShell
            user={accountMenuUser}
            isLoggingOut={isLoggingOut}
            theme={theme}
            onThemeToggle={() => setTheme((value) => (value === "dark" ? "light" : "dark"))}
            onAccountSettings={handleAccountSettings}
            onLogout={handleLogoutAndShift}
          >
            {showSchedulePage ? (
              <ScheduleShiftFlow
                games={scheduleFlowGames}
                theme={theme}
                hostName={shiftHostName}
                hostAvatarUrl={shiftHostAvatarUrl}
                onCancel={handleCancelScheduleShift}
                onSubmitShift={handleSubmitShift}
                onSubmitSuccess={handleScheduleSuccess}
              />
            ) : showShiftLoadingPage && selectedRole ? (
              <ShiftLoadingPage
                roleTitle={selectedRole.title}
                theme={theme}
                onBack={handleBackToRoles}
              />
            ) : showShiftErrorPage && selectedRole ? (
              <ShiftServiceErrorPage
                roleTitle={selectedRole.title}
                theme={theme}
                message={shiftError ?? "Shift service could not be reached."}
                onBack={handleBackToRoles}
                onRetry={() => void loadShiftState(true)}
              />
            ) : showNoShiftPage ? (
              <NoShiftPage
                roleTitle={selectedRole.title}
                isSupervisor={isSupervisorRole}
                canScheduleShift={Boolean(isSupervisorRole && canManageShifts)}
                showSupervisorPermissionNotice={Boolean(isSupervisorRole && !canManageShifts)}
                theme={theme}
                onBack={handleBackToRoles}
                onScheduleShift={handleOpenScheduleShift}
              />
            ) : showCurrentShiftPage && selectedRole && selectedCurrentShift ? (
              <CurrentShiftSummaryPage
                roleTitle={selectedRole.title}
                theme={theme}
                currentShift={selectedCurrentShift}
                canManageShifts={Boolean(isSupervisorRole && canManageShifts)}
                hubDeepLink={hubDeepLink}
                isRefreshing={isRefreshingShift}
                pendingAction={pendingShiftAction}
                actionNotice={shiftActionNotice}
                actionError={shiftActionError}
                onBack={handleBackToRoles}
                onRefresh={() => void loadShiftState(true)}
                onEdit={handleEditShift}
                onAnnounce={() => void runShiftAction("announce")}
                onCancelShift={() => void runShiftAction("cancel")}
                onStartShift={() => void runShiftAction("start")}
                onEndShift={() => void runShiftAction("end")}
              />
            ) : (
              <main className="flex flex-1 items-center px-4 py-10 sm:px-6 lg:px-8">
                <section className="mx-auto w-full max-w-6xl" aria-labelledby="role-selection-title">
                  <div className="mx-auto mb-8 max-w-2xl text-center">
                    <p className="text-sm font-semibold uppercase tracking-normal text-action-dark">NetTransit command</p>
                    <h1
                      id="role-selection-title"
                      className={[
                        "mt-3 text-4xl font-semibold tracking-normal sm:text-5xl",
                        theme === "light" ? "text-ink" : "text-white",
                      ].join(" ")}
                    >
                      Select your shift role
                    </h1>
                    <p className={["mt-4 text-base leading-7 sm:text-[17px]", theme === "light" ? "text-ink/68" : "text-white/68"].join(" ")}>
                      Open the workspace built for your current duty position across routes, fleet movement, and field response.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
                    {roles.map((role) => (
                      <RoleCard key={role.title} {...role} onClick={(event) => handleRoleClick(event, role)} />
                    ))}
                  </div>
                </section>
              </main>
            )}

            <AuthDialog
              isOpen={isAuthDialogOpen}
              mode={authDialogMode}
              user={user}
              accountError={accountError}
              isRefreshing={isRefreshingAccount}
              onModeChange={setAuthDialogMode}
              onRefresh={handleRefreshAccountAndShift}
              onClose={() => setIsAuthDialogOpen(false)}
            />
          </DashboardShell>
        );
      }}
    </AccountGate>
  );
}
