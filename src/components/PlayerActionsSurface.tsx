import {
  Badge,
  BusFront,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  LogOut,
  MessageCircle,
  MessageSquareWarning,
  Navigation,
  ShieldCheck,
  TramFront,
  TriangleAlert,
  UserRound,
  UserRoundCog,
  X,
  XCircle,
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import type { Player } from "../dashboard";
import type {
  ShiftBusCatalogVariant,
  ShiftBusCatalogVehicle,
  ShiftPlayerActionCommand,
} from "../shifts";
import { formatRelativeTime } from "../utils/relativeTime";
import { getBusImageSrc, prettifyBusName } from "../utils/busImages";
import { Avatar } from "./Avatar";
import "./PlayerActionsSurface.css";

export type PlayerActionId =
  | "message_operator"
  | "warn_operator"
  | "teleport_self_to_player"
  | "bring_player_to_self"
  | "spawn_bus"
  | "team_bus_operator"
  | "team_passenger"
  | "team_transit_police"
  | "kick"
  | "kick_with_reason";

type ActionDefinition = {
  id: PlayerActionId;
  label: (username: string) => string;
  shortLabel: string;
  icon: typeof Navigation;
  destructive?: boolean;
};

export const PLAYER_ACTION_GROUPS: Array<{ label: string; actions: ActionDefinition[] }> = [
  {
    label: "Communication",
    actions: [
      {
        id: "message_operator",
        label: (username) => `Message ${username}`,
        shortLabel: "Message Operator",
        icon: MessageCircle,
      },
      {
        id: "warn_operator",
        label: (username) => `Warn ${username}`,
        shortLabel: "Warn Operator",
        icon: TriangleAlert,
        destructive: true,
      },
    ],
  },
  {
    label: "Movement",
    actions: [
      {
        id: "teleport_self_to_player",
        label: (username) => `Teleport me to ${username}`,
        shortLabel: "Teleport to player",
        icon: Navigation,
      },
      {
        id: "bring_player_to_self",
        label: (username) => `Bring ${username} to me`,
        shortLabel: "Bring player to me",
        icon: UserRoundCog,
      },
    ],
  },
  {
    label: "Vehicle",
    actions: [
      { id: "spawn_bus", label: () => "Spawn Bus", shortLabel: "Spawn Bus", icon: BusFront },
    ],
  },
  {
    label: "Team",
    actions: [
      {
        id: "team_bus_operator",
        label: () => "Team Bus Operator",
        shortLabel: "Bus Operator",
        icon: TramFront,
      },
      {
        id: "team_passenger",
        label: () => "Team Passenger",
        shortLabel: "Passenger",
        icon: UserRound,
      },
      {
        id: "team_transit_police",
        label: () => "Team Transit Police",
        shortLabel: "Transit Police",
        icon: ShieldCheck,
      },
    ],
  },
  {
    label: "Moderation",
    actions: [
      { id: "kick", label: () => "Kick", shortLabel: "Kick", icon: LogOut, destructive: true },
      {
        id: "kick_with_reason",
        label: () => "Kick with reason",
        shortLabel: "Kick with reason",
        icon: MessageSquareWarning,
        destructive: true,
      },
    ],
  },
];

type ActionListProps = {
  player: Player;
  pending: boolean;
  disabledReason: (action: PlayerActionId) => string | null;
  onAction: (action: PlayerActionId) => void;
  menu?: boolean;
};

function ActionList({ player, pending, disabledReason, onAction, menu = false }: ActionListProps) {
  return (
    <div className={menu ? "player-actions-list player-actions-list--menu" : "player-actions-list"}>
      {PLAYER_ACTION_GROUPS.map((group) => (
        <section className="player-actions-group" key={group.label} aria-label={group.label}>
          <p className="player-actions-group__label">{group.label}</p>
          <div className="player-actions-group__items">
            {group.actions.map((action) => {
              const reason = disabledReason(action.id);
              const Icon = action.icon;
              return (
                <button
                  type="button"
                  role={menu ? "menuitem" : undefined}
                  className={`player-action-button${action.destructive ? " player-action-button--danger" : ""}`}
                  key={action.id}
                  disabled={Boolean(reason) || pending}
                  onClick={() => onAction(action.id)}
                  title={reason || action.label(player.username)}
                  data-player-action
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>
                    <strong>{menu ? action.label(player.username) : action.shortLabel}</strong>
                    {!menu && reason ? <small>{reason}</small> : null}
                  </span>
                  {pending ? <LoaderCircle className="player-action-button__spinner" size={15} /> : null}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export function PlayerActionsContextMenu({
  player,
  x,
  y,
  pending,
  disabledReason,
  onAction,
  onClose,
}: ActionListProps & { x: number; y: number; onClose: () => void }) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const rect = menu.getBoundingClientRect();
    setPosition({
      left: Math.max(10, Math.min(x, window.innerWidth - rect.width - 10)),
      top: Math.max(10, Math.min(y, window.innerHeight - rect.height - 10)),
    });
  }, [x, y]);

  useEffect(() => {
    const menu = menuRef.current;
    const first = menu?.querySelector<HTMLButtonElement>("button[data-player-action]:not(:disabled)");
    first?.focus();
    const closeOnPointer = (event: PointerEvent) => {
      if (!menu?.contains(event.target as Node)) onClose();
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("pointerdown", closeOnPointer);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", closeOnPointer);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-player-action]:not(:disabled)"),
    );
    if (!buttons.length) return;
    event.preventDefault();
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "Home"
      ? 0
      : event.key === "End"
        ? buttons.length - 1
        : event.key === "ArrowDown"
          ? (current + 1 + buttons.length) % buttons.length
          : (current - 1 + buttons.length) % buttons.length;
    (buttons[next] as HTMLButtonElement | undefined)?.focus();
  };

  return createPortal(
    <div
      ref={menuRef}
      className="player-actions-context"
      style={position}
      role="menu"
      aria-label={`Actions for ${player.username}`}
      onKeyDown={handleKeyDown}
    >
      <header className="player-actions-context__header">
        <strong>{player.username}</strong>
        <span>{player.displayName}</span>
      </header>
      <ActionList
        player={player}
        pending={pending}
        disabledReason={disabledReason}
        onAction={(action) => {
          onClose();
          onAction(action);
        }}
        menu
      />
    </div>,
    document.body,
  );
}

const historyLabel = (command: ShiftPlayerActionCommand) => {
  if (command.action === "set_team") return `Team ${command.team || "change"}`;
  if (command.action === "spawn_bus") {
    return `Spawn ${[command.vehicle?.vehicleName, command.vehicle?.variantName].filter(Boolean).join(" / ")}`;
  }
  if (command.action === "teleport_self_to_player") return "Teleport to player";
  if (command.action === "bring_player_to_self") return "Bring player";
  if (command.action === "kick") return command.reason === "Kicked by a NET Shift Supervisor." ? "Kick" : "Kick with reason";
  return command.action;
};

export function PlayerActionsPanel({
  player,
  avatarUrl,
  history,
  historyLoading,
  historyError,
  pending,
  disabledReason,
  onAction,
}: Omit<ActionListProps, "player" | "menu"> & {
  player: Player | null;
  avatarUrl: string | null;
  history: ShiftPlayerActionCommand[];
  historyLoading: boolean;
  historyError: string | null;
}) {
  if (!player) {
    return (
      <section className="player-actions-panel player-actions-panel--empty">
        <ShieldCheck size={28} />
        <h3>Select a player</h3>
        <p>Choose a map marker or player row, then open Actions.</p>
      </section>
    );
  }

  return (
    <section className="player-actions-panel" aria-label={`Supervisor actions for ${player.username}`}>
      <header className="player-actions-panel__identity">
        <Avatar src={avatarUrl} alt={`${player.username} avatar`} className="player-actions-panel__avatar" />
        <div>
          <p>Supervisor actions</p>
          <h3>{player.username}</h3>
          <span>{player.displayName}</span>
        </div>
        <Badge size={19} aria-hidden="true" />
      </header>

      <ActionList
        player={player}
        pending={pending}
        disabledReason={disabledReason}
        onAction={onAction}
      />

      <section className="player-actions-history">
        <header>
          <div>
            <p>Private audit</p>
            <h4>Recent actions</h4>
          </div>
          {historyLoading ? <LoaderCircle className="player-action-button__spinner" size={16} /> : null}
        </header>
        {historyError ? <p className="player-actions-history__error">{historyError}</p> : null}
        {!historyLoading && !historyError && history.length === 0 ? (
          <p className="player-actions-history__empty">No actions for this player yet.</p>
        ) : null}
        <div className="player-actions-history__list">
          {history.map((command) => {
            const waiting = command.status === "pending" || command.status === "picked_up";
            const succeeded = command.status === "succeeded";
            const StatusIcon = waiting ? Clock3 : succeeded ? CheckCircle2 : XCircle;
            return (
              <article className={`player-actions-history__item player-actions-history__item--${waiting ? "pending" : succeeded ? "success" : "failed"}`} key={command.batchId}>
                <StatusIcon size={16} />
                <div>
                  <strong>{historyLabel(command)}</strong>
                  <span>{command.resultMessage || command.error || command.status.replaceAll("_", " ")}</span>
                </div>
                <time>{formatRelativeTime(command.acknowledgedAt || command.issuedAt)}</time>
              </article>
            );
          })}
        </div>
      </section>
    </section>
  );
}

export function KickDialog({
  player,
  custom,
  pending,
  onCancel,
  onConfirm,
}: {
  player: Player;
  custom: boolean;
  pending: boolean;
  onCancel: () => void;
  onConfirm: (reason?: string) => void;
}) {
  const [reason, setReason] = useState("");
  return createPortal(
    <div className="player-action-modal" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <section className="player-action-dialog" role="dialog" aria-modal="true" aria-labelledby="kick-dialog-title">
        <header>
          <span className="player-action-dialog__danger"><LogOut size={18} /></span>
          <div>
            <p>Moderation</p>
            <h2 id="kick-dialog-title">{custom ? "Kick with reason" : `Kick ${player.username}?`}</h2>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close"><X size={17} /></button>
        </header>
        <p className="player-action-dialog__copy">
          {custom
            ? `The reason below will be shown to ${player.username}.`
            : "The player will see “Kicked by a NET Shift Supervisor.”"}
        </p>
        {custom ? (
          <label className="player-action-dialog__field">
            <span>Reason</span>
            <textarea
              autoFocus
              maxLength={300}
              rows={4}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Enter a clear reason…"
            />
            <small>{reason.trim().length}/300</small>
          </label>
        ) : null}
        <footer>
          <button type="button" className="player-action-dialog__secondary" onClick={onCancel} disabled={pending}>Cancel</button>
          <button
            type="button"
            className="player-action-dialog__confirm player-action-dialog__confirm--danger"
            onClick={() => onConfirm(custom ? reason.trim() : undefined)}
            disabled={pending || (custom && reason.trim().length === 0)}
          >
            {pending ? <LoaderCircle className="player-action-button__spinner" size={16} /> : <LogOut size={16} />}
            Confirm kick
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

export function OperatorMessageDialog({
  player,
  kind,
  pending,
  onCancel,
  onSend,
}: {
  player: Player;
  kind: "message" | "warning";
  pending: boolean;
  onCancel: () => void;
  onSend: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const warning = kind === "warning";
  const trimmed = text.trim();
  return createPortal(
    <div
      className="player-action-modal"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onCancel()}
    >
      <section
        className={`player-action-dialog${warning ? " player-action-dialog--warning" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="operator-message-title"
      >
        <header>
          <span className={warning ? "player-action-dialog__danger" : "player-action-dialog__message"}>
            {warning ? <TriangleAlert size={18} /> : <MessageCircle size={18} />}
          </span>
          <div>
            <p>Communication</p>
            <h2 id="operator-message-title">
              {warning ? `Warn ${player.username}` : `Message ${player.username}`}
            </h2>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close"><X size={17} /></button>
        </header>
        <p className="player-action-dialog__copy">
          {warning
            ? "This priority warning stays on screen until the operator acknowledges or replies."
            : "The operator can reply, and every dispatcher will see the shared conversation."}
        </p>
        <label className="player-action-dialog__field">
          <span>{warning ? "Warning" : "Message"}</span>
          <textarea
            autoFocus
            maxLength={600}
            rows={5}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={warning ? "Enter a clear priority warning…" : "Write a message to the operator…"}
          />
          <small>{trimmed.length}/600</small>
        </label>
        <footer>
          <button type="button" className="player-action-dialog__secondary" onClick={onCancel} disabled={pending}>Cancel</button>
          <button
            type="button"
            className={`player-action-dialog__confirm${warning ? " player-action-dialog__confirm--danger" : ""}`}
            onClick={() => onSend(trimmed)}
            disabled={pending || trimmed.length === 0}
          >
            {pending ? <LoaderCircle className="player-action-button__spinner" size={16} /> : warning ? <TriangleAlert size={16} /> : <MessageCircle size={16} />}
            {warning ? "Send warning" : "Send message"}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

export function BusSpawnDialog({
  player,
  catalog,
  pending,
  forceReplaceConfirmation = false,
  onCancel,
  onSpawn,
}: {
  player: Player;
  catalog: ShiftBusCatalogVehicle[];
  pending: boolean;
  forceReplaceConfirmation?: boolean;
  onCancel: () => void;
  onSpawn: (vehicle: ShiftBusCatalogVehicle, variant: ShiftBusCatalogVariant, replaceExisting: boolean) => void;
}) {
  const [selection, setSelection] = useState<{ vehicle: ShiftBusCatalogVehicle; variant: ShiftBusCatalogVariant } | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(forceReplaceConfirmation);
  const ownsVehicle = Boolean(player.vehicle) || forceReplaceConfirmation;
  const variantCount = useMemo(() => catalog.reduce((sum, vehicle) => sum + vehicle.variants.length, 0), [catalog]);

  return createPortal(
    <div className="player-action-modal" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <section className="bus-spawn-dialog" role="dialog" aria-modal="true" aria-labelledby="bus-spawn-title">
        <header>
          <div>
            <p>Bus Operator catalog · {variantCount} buses</p>
            <h2 id="bus-spawn-title">Spawn bus for {player.username}</h2>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close"><X size={18} /></button>
        </header>
        <div className="bus-spawn-dialog__catalog">
          {catalog.map((vehicle) => (
            <section className="bus-spawn-family" key={vehicle.vehicleName}>
              <header>
                <h3>{prettifyBusName(vehicle.displayName) || vehicle.displayName}</h3>
                <span>{vehicle.variantCount} variants</span>
              </header>
              <div className="bus-spawn-family__grid">
                {vehicle.variants.map((variant) => {
                  const selected = selection?.variant.modelName === variant.modelName;
                  const image = getBusImageSrc(variant.previewKey || variant.modelName);
                  return (
                    <button
                      type="button"
                      className={`bus-spawn-card${selected ? " bus-spawn-card--selected" : ""}`}
                      key={variant.modelName}
                      onClick={() => {
                        setSelection({ vehicle, variant });
                        setConfirmReplace(false);
                      }}
                      aria-pressed={selected}
                    >
                      <span className="bus-spawn-card__preview">
                        {image ? <img src={image} alt="" /> : <BusFront size={28} />}
                      </span>
                      <strong>{variant.displayName}</strong>
                      <small>{variant.modelName}</small>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        <footer>
          <div>
            <strong>{selection ? `${selection.vehicle.displayName} / ${selection.variant.displayName}` : "Choose a bus"}</strong>
            <span>{ownsVehicle ? "Existing target-owned vehicles require replacement confirmation." : "The bus will be spawned safely beside the player."}</span>
          </div>
          {selection && ownsVehicle && !confirmReplace ? (
            <button type="button" className="player-action-dialog__confirm player-action-dialog__confirm--danger" onClick={() => setConfirmReplace(true)}>
              Replace existing bus
            </button>
          ) : (
            <button
              type="button"
              className="player-action-dialog__confirm"
              disabled={!selection || pending}
              onClick={() => selection && onSpawn(selection.vehicle, selection.variant, ownsVehicle)}
            >
              {pending ? <LoaderCircle className="player-action-button__spinner" size={16} /> : <BusFront size={16} />}
              {ownsVehicle ? "Confirm replacement" : "Spawn bus"}
            </button>
          )}
        </footer>
      </section>
    </div>,
    document.body,
  );
}
