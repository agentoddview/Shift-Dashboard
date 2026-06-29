import { useCallback, useEffect, useState, type ReactNode } from "react";
import { fetchAccountUser, hasCompleteAccount, logoutAccount, type AccountUser } from "../auth";
import { AccountSetup } from "./AccountSetup";
import { DashboardShell } from "./DashboardShell";

type AccountGateProps = {
  children: (props: { user: AccountUser; onLogout: () => Promise<void>; isLoggingOut: boolean }) => ReactNode;
};

export function AccountGate({ children }: AccountGateProps) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadUser = useCallback(async () => {
    setError(null);
    const accountUser = await fetchAccountUser();
    setUser(accountUser);
  }, []);

  useEffect(() => {
    let isMounted = true;

    fetchAccountUser()
      .then((accountUser) => {
        if (isMounted) setUser(accountUser);
      })
      .catch(() => {
        if (isMounted) setError("Account service could not be reached. Check the API deployment and try again.");
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleRetry = useCallback(async () => {
    setIsRetrying(true);
    try {
      await loadUser();
    } catch {
      setError("Account service could not be reached. Check the API deployment and try again.");
    } finally {
      setIsRetrying(false);
    }
  }, [loadUser]);

  const handleLogout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await logoutAccount();
      await loadUser();
    } finally {
      setIsLoggingOut(false);
    }
  }, [loadUser]);

  if (isLoading) {
    return (
      <DashboardShell>
        <main className="flex flex-1 items-center justify-center px-4 py-10">
          <div className="rounded-lg border border-white/10 bg-black/42 px-5 py-4 text-sm text-white/68 backdrop-blur-xl">
            Checking account...
          </div>
        </main>
      </DashboardShell>
    );
  }

  if (!hasCompleteAccount(user)) {
    return (
      <DashboardShell>
        <AccountSetup user={user} error={error} isRetrying={isRetrying} onRetry={handleRetry} />
      </DashboardShell>
    );
  }

  return <>{children({ user: user as AccountUser, onLogout: handleLogout, isLoggingOut })}</>;
}
