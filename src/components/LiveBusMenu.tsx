import React, { useMemo } from "react";
import { Bus } from "lucide-react";
import type { Server } from "../dashboard";
import type { ShiftBusPresence } from "../shifts";
import { useTheme } from "../ThemeContext";
import { prettifyBusName, getBusImageSrc } from "../utils/busImages";
import "./LiveBusMenu.css";

export type LiveBusMenuProps = {
  servers: Server[];
  buses?: ShiftBusPresence[];
  onSelectPlayer: (userId: number, serverId: string) => void;
  serverLabel?: string;
  onPlayerContextMenu?: (event: React.MouseEvent<HTMLElement>, userId: number) => void;
};

type BusEntry = {
  userId: number;
  displayName: string;
  username: string;
  serverId: string;
  bus: string;
  prettyBus: string;
  vehicle: string;
  routeCode: string | null;
  imageSrc: string | null;
};

type ServerBusGroup = {
  serverId: string;
  serverLabel: string;
  buses: BusEntry[];
};

const isValidVehicle = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return false;
  const normalized = String(value).trim().toLowerCase();
  return normalized.length > 0 && !["0", "n/a", "none", "not in vehicle", "no vehicle"].includes(normalized);
};

const buildBusEntries = (
  servers: Server[],
  busTelemetry: ShiftBusPresence[],
  serverLabel: string,
): ServerBusGroup[] => {
  const groups: ServerBusGroup[] = [];
  for (const server of servers) {
    const buses: BusEntry[] = [];
    if (busTelemetry.length > 0) {
      for (const bus of busTelemetry) {
        if (!isValidVehicle(bus.vehicleId)) continue;
        const rawOperatorId = bus.operatorRobloxUserId;
        const userId =
          rawOperatorId === null || rawOperatorId === undefined || String(rawOperatorId).trim() === ""
            ? Number.NaN
            : Number(rawOperatorId);
        const player = Number.isFinite(userId)
          ? server.players.find((candidate) => candidate.userId === userId)
          : server.players.find((candidate) => candidate.username === bus.operatorUsername);
        const busRaw = bus.vehicleType || player?.bus || bus.vehicleName || null;
        const operatorName = player?.displayName || player?.username || bus.operatorUsername || "Unassigned";
        buses.push({
          userId: player?.userId || (Number.isFinite(userId) ? userId : 0),
          displayName: operatorName,
          username: player?.username || bus.operatorUsername || "Unassigned",
          serverId: server.serverId,
          bus: busRaw ?? "Unknown",
          prettyBus: prettifyBusName(busRaw) ?? "Unknown Bus",
          vehicle: String(bus.vehicleId),
          routeCode: bus.routeCode ?? player?.routeCode ?? null,
          imageSrc: getBusImageSrc(busRaw),
        });
      }
    } else {
      for (const player of server.players ?? []) {
        if (!isValidVehicle(player.vehicle as string | null | undefined)) continue;
        const busRaw = player.bus ?? null;
        const pretty = prettifyBusName(busRaw);
        const vehicleStr =
          player.vehicle === null || player.vehicle === undefined || player.vehicle === ""
            ? "N/A"
            : String(player.vehicle);
        buses.push({
          userId: player.userId,
          displayName: player.displayName || player.username,
          username: player.username,
          serverId: server.serverId,
          bus: busRaw ?? "Unknown",
          prettyBus: pretty ?? "Unknown Bus",
          vehicle: vehicleStr,
          routeCode: player.routeCode ?? null,
          imageSrc: getBusImageSrc(busRaw),
        });
      }
    }
    if (buses.length > 0) {
      groups.push({
        serverId: server.serverId,
        serverLabel,
        buses,
      });
    }
  }
  return groups;
};

export const LiveBusMenu: React.FC<LiveBusMenuProps> = ({
  servers,
  buses = [],
  onSelectPlayer,
  serverLabel = "Lower Mystic",
  onPlayerContextMenu,
}) => {
  const { theme } = useTheme();
  const groups = useMemo(() => buildBusEntries(servers, buses, serverLabel), [buses, serverLabel, servers]);
  const totalBuses = useMemo(() => groups.reduce((sum, g) => sum + g.buses.length, 0), [groups]);

  const rootClassName =
    theme === "light" ? "live-bus-menu live-bus-menu--light" : "live-bus-menu live-bus-menu--dark";

  return (
    <section className={rootClassName} aria-label="Live Bus Menu">
      <header className="live-bus-menu__header">
        <div>
          <p className="live-bus-menu__eyebrow">Fleet</p>
          <h3 className="live-bus-menu__title">Live Bus Menu</h3>
        </div>
        <span className="live-bus-menu__count">{totalBuses} active</span>
      </header>

      <div className="live-bus-menu__scroll">
        {groups.length === 0 ? (
          <div className="live-bus-menu__empty">
            <p className="live-bus-menu__empty-title">No active buses</p>
            <p className="live-bus-menu__empty-copy">
              Buses will appear here when players are driving vehicles in-game.
            </p>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.serverId} className="live-bus-menu__server-group">
              <p className="live-bus-menu__server-label">{group.serverLabel}</p>
              <div className="live-bus-menu__bus-list">
                {group.buses.map((entry) => (
                  <button
                    key={`${entry.serverId}-${entry.vehicle}-${entry.userId}`}
                    type="button"
                    className="live-bus-menu__bus-row"
                    disabled={entry.userId <= 0}
                    onClick={() => {
                      if (entry.userId > 0) onSelectPlayer(entry.userId, entry.serverId);
                    }}
                    onContextMenu={(event) => {
                      if (entry.userId > 0) onPlayerContextMenu?.(event, entry.userId);
                    }}
                    title={`${entry.displayName} — ${entry.prettyBus}`}
                  >
                    <div className="live-bus-menu__bus-thumb">
                      {entry.imageSrc ? (
                        <img
                          className="live-bus-menu__bus-thumb-img"
                          src={entry.imageSrc}
                          alt={entry.prettyBus}
                        />
                      ) : (
                        <Bus size={18} className="live-bus-menu__bus-thumb-icon" />
                      )}
                    </div>
                    <div className="live-bus-menu__bus-info">
                      <span className="live-bus-menu__bus-model">{entry.prettyBus}</span>
                      <span className="live-bus-menu__bus-meta">
                        #{entry.vehicle}
                        {entry.routeCode ? ` · Rt ${entry.routeCode}` : ""}
                      </span>
                    </div>
                    <span className="live-bus-menu__bus-driver">{entry.displayName}</span>
                  </button>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </section>
  );
};

export default LiveBusMenu;
