import { nameColorForPlayer } from "./utils/nameColor";
import type { ShiftPlayerTimetableSummary } from "./shifts";

export type PlayerPosition = {
  worldX: number | null;
  worldZ: number | null;
  mapX: number | null;
  mapY: number | null;
};

export type Player = {
  userId: number;
  username: string;
  displayName: string;
  role: string;
  team: string;
  teamColor: string | null;
  rank: string | null;
  miles?: number | null;
  speedMph?: number | null;
  speed?: number | null;
  gameMiles?: number | null;
  vehicle?: string | number | null;
  bus?: string | null;
  routeCode?: string | null;
  currentStopCode?: string | null;
  nextStop?: string | null;
  orderedRouteStops?: string[] | null;
  stopsServed?: number | null;
  freedriveEnabled?: boolean | null;
  cash: number | null;
  status: string;
  joinedAt: string;
  conversationUnreadCount?: number;
  conversationHasUnreadAlert?: boolean;
  timetable?: ShiftPlayerTimetableSummary | null;
  position?: PlayerPosition | null;
};

export type Server = {
  serverId: string;
  placeId: number | null;
  jobId: string | null;
  updatedAt: string;
  players: Player[];
};

export const shortenServerId = (id: string) => {
  if (!id) return "-";
  const [, jobId] = id.split(":");
  const value = jobId || id;
  return value.length > 8 ? `${value.slice(0, 8)}...` : value;
};

export const getRoleFromRank = (rank?: string | number | null): string | null => {
  const numeric = typeof rank === "number" ? rank : Number(rank);
  if (Number.isFinite(numeric)) {
    if (numeric >= 235 && numeric <= 255) return "Administration";
    if (numeric === 123) return "Lead Supervisor";
    if (numeric >= 121 && numeric <= 122) return "Supervisor";
  }

  const normalized = String(rank ?? "").toLowerCase();
  if (!normalized) return null;
  if (normalized.includes("administration") || normalized.includes("admin")) return "Administration";
  if (normalized.includes("lead supervisor")) return "Lead Supervisor";
  if (normalized.includes("supervisor")) return "Supervisor";
  if (normalized.includes("founder")) return "Founder";
  if (normalized.includes("chief of staff")) return "Chief of Staff";
  if (normalized.includes("developer")) return "Developer";
  return null;
};

export const getStaffHighlight = (rank?: string | null): { color?: string; icon?: string } => {
  const role = getRoleFromRank(rank);
  const color = nameColorForPlayer({ groupRank: rank ? Number(rank) : undefined, role });
  if (!role) return { color };
  if (role === "Administration" || role === "Founder") return { color: color ?? "#ef4444", icon: "👑" };
  if (role === "Chief of Staff") return { color: color ?? "#38bdf8", icon: "👔" };
  if (role === "Developer") return { color: color ?? "#f97316", icon: "🔧" };
  if (role === "Lead Supervisor" || role === "Supervisor") return { color: color ?? "#22c55e", icon: "🛡" };
  return { color };
};
