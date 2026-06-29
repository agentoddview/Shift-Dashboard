import { useEffect, useState, type MouseEvent } from "react";
import { hasCompleteAccount } from "./auth";
import { AccountGate } from "./components/AccountGate";
import { AuthDialog, type AuthDialogMode } from "./components/AuthDialog";
import { DashboardShell } from "./components/DashboardShell";
import { NoShiftPage } from "./components/NoShiftPage";
import { RoleCard } from "./components/RoleCard";
import { ScheduleShiftFlow } from "./components/ScheduleShiftFlow";
import { roles } from "./data/roles";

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
        const accountComplete = hasCompleteAccount(user);
        const accountMenuUser = user?.robloxUserId ? user : null;

        function handleRoleClick(event: MouseEvent<HTMLAnchorElement>, role: Role) {
          event.preventDefault();

          if (accountComplete) {
            setSelectedRole(role);
            setIsSchedulingShift(false);
            window.history.pushState(null, "", role.href);
            return;
          }

          setAuthDialogMode("login");
          setIsAuthDialogOpen(true);
        }

        function handleAccountSettings() {
          setAuthDialogMode("register");
          setIsAuthDialogOpen(true);
        }

        function handleBackToRoles() {
          setSelectedRole(null);
          setIsSchedulingShift(false);
          window.history.pushState(null, "", "#role-selection-title");
        }

        function handleOpenScheduleShift() {
          setIsSchedulingShift(true);
          window.history.pushState(null, "", "#schedule-shift");
        }

        function handleCancelScheduleShift() {
          setIsSchedulingShift(false);
          window.history.pushState(null, "", selectedRole?.href ?? "#supervisor");
        }

        const showSchedulePage = accountComplete && selectedRole?.title === "Supervisor" && isSchedulingShift;
        const showNoShiftPage = accountComplete && selectedRole;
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
            onLogout={onLogout}
            isLoggingOut={isLoggingOut}
            theme={theme}
            onThemeToggle={() => setTheme((value) => (value === "dark" ? "light" : "dark"))}
            onAccountSettings={handleAccountSettings}
          >
            {showSchedulePage ? (
              <ScheduleShiftFlow
                theme={theme}
                hostName={shiftHostName}
                hostAvatarUrl={shiftHostAvatarUrl}
                onCancel={handleCancelScheduleShift}
              />
            ) : showNoShiftPage ? (
              <NoShiftPage
                roleTitle={selectedRole.title}
                isSupervisor={selectedRole.title === "Supervisor"}
                theme={theme}
                onBack={handleBackToRoles}
                onScheduleShift={handleOpenScheduleShift}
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
              onRefresh={onRefreshAccount}
              onClose={() => setIsAuthDialogOpen(false)}
            />
          </DashboardShell>
        );
      }}
    </AccountGate>
  );
}
