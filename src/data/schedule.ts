export const scheduleGames = [
  {
    id: "mbta-lower-mystic",
    name: "MBTA Lower Mystic",
    description: "Lower Mystic service pattern with core MBTA route coverage.",
    imageSrc: "/assets/game-lower-mystic.png",
    imagePosition: "center",
    routes: ["104", "105", "106", "110", "112", "Shuttle"],
  },
  {
    id: "mbta-downtown",
    name: "MBTA Downtown",
    description: "Compact downtown operations with short-turn coverage.",
    imageSrc: "/assets/game-downtown.png",
    imagePosition: "center",
    routes: ["7", "9"],
  },
  {
    id: "wrta-main-south",
    name: "WRTA Main South",
    description: "Main South corridor coverage with Polar Park event service.",
    imageSrc: "/assets/game-wrta-main-south.png",
    imagePosition: "center",
    routes: ["80", "27", "25", "19", "40", "7", "Polar Park Shuttle"],
  },
] as const;

export const scheduleTimezones = [
  { value: "America/New_York", label: "Eastern Time" },
  { value: "America/Chicago", label: "Central Time" },
  { value: "America/Los_Angeles", label: "Pacific Time" },
  { value: "UTC", label: "UTC" },
] as const;
