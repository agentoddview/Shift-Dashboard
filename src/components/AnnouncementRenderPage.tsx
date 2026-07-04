import { useMemo } from "react";
import { scheduleGames, type ScheduleGame } from "../data/schedule";
import { AnnouncementImageCard } from "./ScheduleShiftFlow";

type AnnouncementRenderPayload = {
  mode?: "announcement" | "followup";
  gameId?: string;
  gameName?: string;
  routes?: string[];
  date?: string;
  time?: string;
  timezone?: string;
  notes?: string;
  hostName?: string;
  hostAvatarUrl?: string | null;
  voting?: {
    enabled?: boolean;
    minAttendance?: number | null;
  };
  slots?: {
    supervisor?: Array<{
      route?: string;
      discordUserId?: string;
      name?: string;
      avatarUrl?: string | null;
      claimedAt?: string | null;
    }>;
    tpd?: Array<{
      route?: string;
      discordUserId?: string;
      name?: string;
      avatarUrl?: string | null;
      claimedAt?: string | null;
    }>;
  };
};

function decodeBase64UrlJson(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = window.atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json) as AnnouncementRenderPayload;
}

function getPayloadFromHash() {
  const [, query = ""] = window.location.hash.split("?");
  const params = new URLSearchParams(query);
  const encodedData = params.get("data");

  if (!encodedData) {
    throw new Error("Missing announcement render data.");
  }

  return decodeBase64UrlJson(encodedData);
}

function getWidthFromHash() {
  const [, query = ""] = window.location.hash.split("?");
  const params = new URLSearchParams(query);
  const width = Number(params.get("width"));

  if (!Number.isFinite(width)) {
    return 730;
  }

  return Math.min(Math.max(Math.round(width), 360), 1200);
}

function getRenderGame(payload: AnnouncementRenderPayload): ScheduleGame {
  const configuredGame = scheduleGames.find((game) => game.id === payload.gameId);

  if (configuredGame) {
    return {
      ...configuredGame,
      name: payload.gameName?.trim() || configuredGame.name,
      routes: payload.routes?.length ? payload.routes : configuredGame.routes,
    };
  }

  return {
    ...scheduleGames[0],
    id: payload.gameId?.trim() || scheduleGames[0].id,
    name: payload.gameName?.trim() || scheduleGames[0].name,
    routes: payload.routes?.length ? payload.routes : scheduleGames[0].routes,
  };
}

export function AnnouncementRenderPage() {
  const payloadResult = useMemo(() => {
    try {
      return { payload: getPayloadFromHash(), error: null };
    } catch (error) {
      return {
        payload: null,
        error: error instanceof Error ? error.message : "Announcement render data could not be decoded.",
      };
    }
  }, []);

  if (payloadResult.error || !payloadResult.payload) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#070b14] p-6 text-white">
        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-5 text-sm text-white/72">
          {payloadResult.error}
        </div>
      </main>
    );
  }

  const payload = payloadResult.payload;
  const selectedGame = getRenderGame(payload);
  const renderWidth = getWidthFromHash();

  return (
    <main className="min-h-screen bg-[#070b14] p-0 text-white">
      <div style={{ width: `${renderWidth}px`, maxWidth: "none" }}>
        <AnnouncementImageCard
          mode={payload.mode === "followup" ? "followup" : "announcement"}
          selectedGame={selectedGame}
          selectedRoutes={payload.routes ?? []}
          date={payload.date ?? ""}
          time={payload.time ?? ""}
          timezone={payload.timezone ?? "America/New_York"}
          notes={payload.notes ?? ""}
          hostName={payload.hostName?.trim() || "Shift Supervisor"}
          hostAvatarUrl={payload.hostAvatarUrl ?? null}
          voting={payload.voting}
          slots={payload.slots}
        />
      </div>
    </main>
  );
}
