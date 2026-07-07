export type ScheduleGame = {
  id: string;
  name: string;
  description: string;
  imageSrc: string;
  announcementImageSrc?: string;
  imagePosition: string;
  routes: string[];
};

type ShiftConfigGame = {
  id: string;
  name: string;
  routes: string[];
};

type GamePresentation = Pick<ScheduleGame, "description" | "imageSrc" | "announcementImageSrc" | "imagePosition">;

const gamePresentation: Record<string, GamePresentation> = {
  "mbta-lower-mystic": {
    description: "Lower Mystic service pattern with core MBTA route coverage.",
    imageSrc: "/assets/game-lower-mystic.png",
    announcementImageSrc: "/assets/announcement-lower-mystic.png",
    imagePosition: "center",
  },
  "mbta-downtown": {
    description: "Compact downtown operations with short-turn coverage.",
    imageSrc: "/assets/game-downtown.png",
    announcementImageSrc: "/assets/announcement-downtown.png",
    imagePosition: "center",
  },
  "wrta-main-south": {
    description: "Main South corridor coverage with Polar Park event service.",
    imageSrc: "/assets/game-wrta-main-south.png",
    imagePosition: "center",
  },
};

export const scheduleGames: ScheduleGame[] = [
  {
    id: "mbta-lower-mystic",
    name: "MBTA Lower Mystic",
    ...gamePresentation["mbta-lower-mystic"],
    routes: ["104", "105", "106", "110", "112", "Shuttle"],
  },
  {
    id: "mbta-downtown",
    name: "MBTA Downtown",
    ...gamePresentation["mbta-downtown"],
    routes: ["7", "9"],
  },
  {
    id: "wrta-main-south",
    name: "WRTA Main South",
    ...gamePresentation["wrta-main-south"],
    routes: ["80", "27", "25", "19", "40", "7", "Polar Park Shuttle"],
  },
];

export function createScheduleGamesFromConfig(games: ShiftConfigGame[] | null | undefined) {
  if (!games?.length) return scheduleGames;

  const configuredGames = games
    .filter((game) => game.id && game.name && game.routes.length > 0)
    .map((game) => {
      const presentation = gamePresentation[game.id] ?? {
        description: `${game.name} private server operations.`,
        imageSrc: "/assets/game-lower-mystic.png",
        imagePosition: "center",
      };

      return {
        id: game.id,
        name: game.name,
        description: presentation.description,
        imageSrc: presentation.imageSrc,
        announcementImageSrc: presentation.announcementImageSrc,
        imagePosition: presentation.imagePosition,
        routes: game.routes,
      };
    });

  return configuredGames.length > 0 ? configuredGames : scheduleGames;
}

export const scheduleTimezones = [
  { value: "America/New_York", label: "Eastern Time" },
  { value: "America/Chicago", label: "Central Time" },
  { value: "America/Los_Angeles", label: "Pacific Time" },
  { value: "UTC", label: "UTC" },
] as const;
