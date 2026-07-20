import { useCallback, useEffect, useState, type ReactNode } from "react";
import { fetchAccountUser, logoutAccount, type AccountUser } from "../auth";
import { AccountTimeZoneProvider } from "../TimezoneContext";
import { DEFAULT_TIME_ZONE, setActiveDisplayTimeZone } from "../timezone";

type AccountGateProps = {
  children: (props: {
    user: AccountUser | null;
    accountError: string | null;
    isAccountLoading: boolean;
    isRefreshingAccount: boolean;
    isLoggingOut: boolean;
    onRefreshAccount: () => Promise<void>;
    onLogout: () => Promise<void>;
  }) => ReactNode;
};

export function AccountGate({ children }: AccountGateProps) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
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

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await loadUser();
    } catch {
      setError("Account service could not be reached. Check the API deployment and try again.");
    } finally {
      setIsRefreshing(false);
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

  const displayTimeZone = user?.preferences?.timezone || DEFAULT_TIME_ZONE;
  setActiveDisplayTimeZone(displayTimeZone);

  return (
    <AccountTimeZoneProvider timeZone={displayTimeZone}>
      {children({
        user,
        accountError: error,
        isAccountLoading: isLoading,
        isRefreshingAccount: isRefreshing,
        isLoggingOut,
        onRefreshAccount: handleRefresh,
        onLogout: handleLogout,
      })}
    </AccountTimeZoneProvider>
  );
}
