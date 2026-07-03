import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";
import { hasCompleteAccount } from "./auth";
import { AccountGate } from "./components/AccountGate";
import { AnnouncementRenderPage } from "./components/AnnouncementRenderPage";
import { AuthDialog, type AuthDialogMode } from "./components/AuthDialog";
import { ConfirmActionDialog } from "./components/ConfirmActionDialog";
import { DashboardShell } from "./components/DashboardShell";
import { NoShiftPage } from "./components/NoShiftPage";
import { RoleCard } from "./components/RoleCard";
import { ScheduleShiftFlow, type ScheduleSubmitMode } from "./components/ScheduleShiftFlow";
import {
  CurrentShiftSummaryPage,
  ConfirmedRolePlaceholderPage,
  JoinShiftPromptPage,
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
  getShiftLive,
  startShift,
  ShiftApiError,
  type CurrentShift,
  type MyShiftStatus,
  type ShiftPayload,
  type ShiftConfig,
  type ShiftLiveState,
} from "./shifts";

const AUTH_DIALOG_STORAGE_KEY = "shiftDashboardAuthDialogMode";
type Role = (typeof roles)[number];
type ShiftAction = "announce" | "cancel" | "start" | "end";

const shiftActionCopy: Record<
  ShiftAction,
  {
    title: string;
    description: string;
    confirmLabel: string;
    success: string;
    tone?: "primary" | "danger";
  }
> = {
  announce: {
    title: "Queue Discord announcement?",
    description: "This will queue the current shift for the Discord announcement worker. If dry-run mode is enabled, no real Discord post will be sent.",
    confirmLabel: "Queue announcement",
    success: "Discord announcement queued.",
  },
  cancel: {
    title: "Cancel scheduled shift?",
    description: "This removes the scheduled shift from the active dashboard flow. It will not edit Discord messages or Roblox servers.",
    confirmLabel: "Cancel shift",
    success: "Shift canceled.",
    tone: "danger",
  },
  start: {
    title: "Start this shift?",
    description: "This opens the shift and lets the Roblox hub prepare the reserved server when players join.",
    confirmLabel: "Start shift",
    success: "Shift started.",
  },
  end: {
    title: "End active shift?",
    description: "This ends the current shift and returns the dashboard to the no-shift state.",
    confirmLabel: "End shift",
    success: "Shift ended.",
    tone: "danger",
  },
};

function findRoleFromHash() {
  return roles.find((role) => role.href === window.location.hash) ?? null;
}

export default function App() {
  if (window.location.hash.startsWith("#announcement-render")) {
    return <AnnouncementRenderPage />;
  }

  return <ShiftDashboardApp />;
}

function ShiftDashboardApp() {
  const [authDialogMode, setAuthDialogMode] = useState<AuthDialogMode>("login");
  const [isAuthDialogOpen, setIsAuthDialogOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(() => findRoleFromHash());
  const [isSchedulingShift, setIsSchedulingShift] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [shiftConfig, setShiftConfig] = useState<ShiftConfig | null>(null);
  const [currentShift, setCurrentShift] = useState<CurrentShift | null>(null);
  const [shiftLiveState, setShiftLiveState] = useState<ShiftLiveState | null>(null);
  const [myShiftStatus, setMyShiftStatus] = useState<MyShiftStatus | null>(null);
  const [isShiftLoading, setIsShiftLoading] = useState(true);
  const [isRefreshingShift, setIsRefreshingShift] = useState(false);
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [pendingShiftAction, setPendingShiftAction] = useState<ShiftAction | null>(null);
  const [confirmShiftAction, setConfirmShiftAction] = useState<ShiftAction | null>(null);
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
      const nextShift = status.currentShift ?? status.nextScheduledShift ?? current.shift ?? null;
      const nextShiftStatus = nextShift?.status?.toLowerCase() ?? "";
      const shouldLoadLiveState =
        Boolean(status.canAccessShifts && nextShift?.id) &&
        (nextShiftStatus === "starting" || nextShiftStatus === "active");
      let nextLiveState: ShiftLiveState | null = null;

      if (shouldLoadLiveState && nextShift?.id) {
        try {
          nextLiveState = await getShiftLive(nextShift.id);
        } catch {
          nextLiveState = null;
        }
      }

      setShiftConfig(config);
      setCurrentShift(nextShift);
      setShiftLiveState(nextLiveState);
      setMyShiftStatus(status);
    } catch (error) {
      setShiftLiveState(null);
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
        const selectedShiftStatus = selectedCurrentShift?.status?.toLowerCase() ?? "";
        const isSelectedShiftActive = selectedShiftStatus === "starting" || selectedShiftStatus === "active";
        const isConfirmedInActiveShift = Boolean(myShiftStatus?.confirmedInActiveShiftServer);

        function handleRoleClick(event: MouseEvent<HTMLAnchorElement>, role: Role) {
          event.preventDefault();

          if (accountComplete) {
            setSelectedRole(role);
            setIsSchedulingShift(false);
            setShiftActionNotice(null);
            setShiftActionError(null);
            setConfirmShiftAction(null);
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
          setConfirmShiftAction(null);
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
          setConfirmShiftAction(null);
          window.history.pushState(null, "", "#role-selection-title");
        }

        function handleOpenScheduleShift() {
          if (!canManageShifts) return;
          setShiftActionNotice(null);
          setShiftActionError(null);
          setConfirmShiftAction(null);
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

        function requestShiftAction(action: ShiftAction) {
          if (!selectedCurrentShift || pendingShiftAction) {
            return;
          }

          setShiftActionNotice(null);
          setShiftActionError(null);
          setConfirmShiftAction(action);
        }

        async function runConfirmedShiftAction() {
          if (!confirmShiftAction || !selectedCurrentShift || pendingShiftAction) {
            return;
          }

          const action = confirmShiftAction;
          const copy = shiftActionCopy[action];
          const runAction = {
            announce: async (id: string) => {
              const result = await announceShift(id);
              return result.shift;
            },
            cancel: cancelShift,
            start: startShift,
            end: endShift,
          }[action];

          setConfirmShiftAction(null);
          setPendingShiftAction(action);
          setShiftActionNotice(null);
          setShiftActionError(null);

          try {
            await runAction(selectedCurrentShift.id);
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
        const showJoinShiftPromptPage =
          Boolean(
            selectedRole &&
              accountComplete &&
              selectedCurrentShift &&
              isSelectedShiftActive &&
              !isConfirmedInActiveShift &&
              !isShiftLoading &&
              !shiftError,
          );
        const showConfirmedRolePage =
          Boolean(
            selectedRole &&
              accountComplete &&
              selectedCurrentShift &&
              isSelectedShiftActive &&
              isConfirmedInActiveShift &&
              !isShiftLoading &&
              !shiftError,
          );
        const showCurrentShiftPage =
          Boolean(
            selectedRole &&
              accountComplete &&
              selectedCurrentShift &&
              !isSelectedShiftActive &&
              !isShiftLoading &&
              !shiftError,
          );
        const shiftHostName =
          user?.displayName ||
          user?.username ||
          user?.discord?.serverDisplayName ||
          user?.discord?.globalName ||
          user?.discord?.username ||
          "Shift Supervisor";
        const shiftHostAvatarUrl = user?.discord?.avatarUrl ?? null;
        const activeConfirmCopy = confirmShiftAction ? shiftActionCopy[confirmShiftAction] : null;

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
            ) : showJoinShiftPromptPage && selectedRole && selectedCurrentShift ? (
              <JoinShiftPromptPage
                roleTitle={selectedRole.title}
                theme={theme}
                currentShift={selectedCurrentShift}
                hubDeepLink={hubDeepLink}
                liveState={shiftLiveState}
                activeServer={myShiftStatus?.activeServer ?? null}
                isRefreshing={isRefreshingShift}
                onBack={handleBackToRoles}
                onRefresh={() => void loadShiftState(true)}
              />
            ) : showConfirmedRolePage && selectedRole && selectedCurrentShift ? (
              <ConfirmedRolePlaceholderPage
                roleTitle={selectedRole.title}
                theme={theme}
                currentShift={selectedCurrentShift}
                liveState={shiftLiveState}
                activePresence={myShiftStatus?.activeShiftPresence ?? null}
                onBack={handleBackToRoles}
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
                onAnnounce={() => requestShiftAction("announce")}
                onCancelShift={() => requestShiftAction("cancel")}
                onStartShift={() => requestShiftAction("start")}
                onEndShift={() => requestShiftAction("end")}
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
            <ConfirmActionDialog
              isOpen={Boolean(activeConfirmCopy)}
              title={activeConfirmCopy?.title ?? ""}
              description={activeConfirmCopy?.description ?? ""}
              confirmLabel={activeConfirmCopy?.confirmLabel ?? "Confirm"}
              tone={activeConfirmCopy?.tone}
              isPending={Boolean(confirmShiftAction && pendingShiftAction === confirmShiftAction)}
              onClose={() => {
                if (!pendingShiftAction) {
                  setConfirmShiftAction(null);
                }
              }}
              onConfirm={() => void runConfirmedShiftAction()}
            />
          </DashboardShell>
        );
      }}
    </AccountGate>
  );
}
