export const roles = [
  {
    title: "Bus Operator",
    description: "Start the in-cab view for route timing, stops, vehicle status, and trip execution.",
    actionLabel: "Enter operator console",
    imageSrc: "/assets/bus-operator.png",
    href: "#bus-operator",
    status: "On route",
    className: "lg:col-span-2 md:col-span-2",
  },
  {
    title: "Dispatcher",
    description: "Monitor live routes, incident queues, headways, and service coverage from command.",
    actionLabel: "Open dispatch",
    imageSrc: "/assets/dispatcher.png",
    href: "#dispatcher",
    status: "Live map",
    className: "lg:col-span-1",
  },
  {
    title: "Supervisor",
    description: "Coordinate field response, road calls, operator support, and fleet exceptions.",
    actionLabel: "Open supervisor",
    imageSrc: "/assets/supervisor.png",
    href: "#supervisor",
    status: "Field unit",
    className: "lg:col-span-1",
  },
] as const;
