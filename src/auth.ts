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
  preferences?: {
    timezone?: string | null;
  };
};

export type AccountTimeZone = {
  id: string;
  label?: string | null;
  abbreviation?: string | null;
  offset?: string | null;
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

export function getLoginUrl(provider: "roblox" | "discord", returnToPath = "/") {
  const safePath = returnToPath.startsWith("/") && !returnToPath.startsWith("//") ? returnToPath : "/";
  const returnTo = new URL(safePath, `${authConfig.siteUrl}/`).toString();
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

export async function fetchAccountTimeZones() {
  const response = await fetch(`${authConfig.accountsApiUrl}/auth/timezones`, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Timezone catalog failed with status ${response.status}`);
  }

  const payload = (await response.json()) as
    | AccountTimeZone[]
    | {
        defaultTimezone?: string;
        timezones?: AccountTimeZone[];
        zones?: AccountTimeZone[];
      };

  return {
    defaultTimezone: Array.isArray(payload) ? "America/New_York" : payload.defaultTimezone || "America/New_York",
    timezones: Array.isArray(payload) ? payload : payload.timezones || payload.zones || [],
  };
}

export async function updateAccountPreferences(timezone: string) {
  const response = await fetch(`${authConfig.accountsApiUrl}/auth/preferences`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ timezone }),
  });

  if (!response.ok) {
    let message = `Account preferences could not be saved (${response.status}).`;
    try {
      const payload = (await response.json()) as { error?: string; message?: string };
      message = payload.message || payload.error || message;
    } catch {
      // Keep the status-based message for non-JSON responses.
    }
    throw new Error(message);
  }

  if (response.status === 204) return null;
  return (await response.json()) as unknown;
}

export function hasCompleteAccount(user: AccountUser | null) {
  if (!user) return false;
  const hasRoblox = Boolean(user.robloxUserId ?? user.permissions?.hasRoblox);
  const hasDiscord = Boolean(user.discord?.id ?? user.permissions?.hasDiscord);
  return hasRoblox && hasDiscord;
}
