export type AccountPermissions = {
  hasRoblox?: boolean;
  hasDiscord?: boolean;
  canSeeDashboard?: boolean;
  canAccessShifts?: boolean;
  canManageShifts?: boolean;
};

export type AccountUser = {
  robloxUserId: number | string | null;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  discord: {
    id: string;
    username: string | null;
    globalName: string | null;
    serverDisplayName: string | null;
    avatarUrl: string | null;
  } | null;
  permissions: AccountPermissions;
};

const accountsApiUrl = (
  import.meta.env.VITE_ACCOUNTS_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  "https://api.netransit.net"
).replace(/\/+$/, "");

const siteUrl = (
  import.meta.env.VITE_SITE_URL ||
  (typeof window !== "undefined" ? window.location.origin : "https://shifts.netransit.net")
).replace(/\/+$/, "");

export const authConfig = {
  accountsApiUrl,
  siteUrl,
};

export function getLoginUrl(provider: "roblox" | "discord") {
  const returnTo = `${authConfig.siteUrl}/`;
  return `${authConfig.accountsApiUrl}/auth/${provider}/login?returnTo=${encodeURIComponent(returnTo)}`;
}

export async function fetchAccountUser() {
  const response = await fetch(`${authConfig.accountsApiUrl}/auth/me`, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Account check failed with status ${response.status}`);
  }

  return (await response.json()) as AccountUser;
}

export async function logoutAccount() {
  await fetch(`${authConfig.accountsApiUrl}/auth/logout`, {
    method: "POST",
    credentials: "include",
  });
}

export function hasCompleteAccount(user: AccountUser | null) {
  if (!user) return false;
  const hasRoblox = Boolean(user.robloxUserId ?? user.permissions?.hasRoblox);
  const hasDiscord = Boolean(user.discord?.id ?? user.permissions?.hasDiscord);
  return hasRoblox && hasDiscord;
}
