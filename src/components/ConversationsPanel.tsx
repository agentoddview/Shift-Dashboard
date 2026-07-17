import {
  ArrowLeft,
  Check,
  CircleAlert,
  Clock3,
  LoaderCircle,
  MessageCircle,
  Reply,
  RotateCcw,
  Send,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Player } from "../dashboard";
import type {
  ShiftConversationMessage,
  ShiftConversationSummary,
} from "../shifts";
import { formatRelativeTime } from "../utils/relativeTime";
import { Avatar } from "./Avatar";
import "./ConversationsPanel.css";

type ConversationsPanelProps = {
  summaries: ShiftConversationSummary[];
  selectedOperatorId: number | null;
  selectedPlayer: Player | null;
  messages: ShiftConversationMessage[];
  loading: boolean;
  error: string | null;
  sending: boolean;
  actorRobloxUserId: number | null;
  avatarUrl: (userId: number) => string;
  onSelectOperator: (userId: number) => void;
  onShowInbox: () => void;
  onSend: (
    userId: number,
    kind: "message" | "warning",
    text: string,
    replyToMessageId?: number | null,
  ) => Promise<void>;
  onRetry: (message: ShiftConversationMessage) => Promise<void>;
};

const isPriority = (kind: ShiftConversationMessage["kind"]) =>
  kind === "warning" || kind === "alert";

const deliveryLabel = (message: ShiftConversationMessage) => {
  if (message.senderKind !== "dispatcher") return null;
  if (message.deliveryStatus === "delivered") return "Delivered";
  if (message.deliveryStatus === "failed") return message.deliveryError || "Delivery failed";
  if (message.deliveryStatus === "expired") return "Delivery expired";
  return "Sending";
};

export default function ConversationsPanel({
  summaries,
  selectedOperatorId,
  selectedPlayer,
  messages,
  loading,
  error,
  sending,
  actorRobloxUserId,
  avatarUrl,
  onSelectOperator,
  onShowInbox,
  onSend,
  onRetry,
}: ConversationsPanelProps) {
  const [kind, setKind] = useState<"message" | "warning">("message");
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<ShiftConversationMessage | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const selectedSummary = useMemo(
    () => summaries.find((summary) => summary.operatorRobloxUserId === selectedOperatorId) || null,
    [selectedOperatorId, summaries],
  );
  const operatorUsername =
    selectedPlayer?.username || selectedSummary?.operatorUsername || "Operator";
  const operatorDisplayName =
    selectedPlayer?.displayName || selectedSummary?.operatorDisplayName || operatorUsername;
  const operatorOnline = Boolean(selectedPlayer || selectedSummary?.operatorOnline);

  useEffect(() => {
    setReplyTo(null);
    setText("");
    setKind("message");
  }, [selectedOperatorId]);

  useEffect(() => {
    if (!loading) threadEndRef.current?.scrollIntoView({ block: "end" });
  }, [loading, messages.length, selectedOperatorId]);

  if (!selectedOperatorId) {
    return (
      <section className="conversations-panel conversations-panel--inbox">
        <header className="conversations-panel__heading">
          <div>
            <p>Shared shift inbox</p>
            <h3>Conversations</h3>
          </div>
          <span>{summaries.reduce((sum, item) => sum + item.unreadCount, 0)} unread</span>
        </header>
        {summaries.length === 0 ? (
          <div className="conversations-panel__empty">
            <MessageCircle size={28} />
            <h4>No conversations yet</h4>
            <p>Message an operator from Actions or wait for an operator to contact Dispatch.</p>
          </div>
        ) : (
          <div className="conversation-inbox-list">
            {summaries.map((summary) => {
              const priority = summary.hasUnreadAlert;
              return (
                <button
                  type="button"
                  className={`conversation-inbox-row${summary.unreadCount ? " conversation-inbox-row--unread" : ""}${priority ? " conversation-inbox-row--priority" : ""}`}
                  key={summary.id}
                  onClick={() => onSelectOperator(summary.operatorRobloxUserId)}
                >
                  <Avatar
                    src={avatarUrl(summary.operatorRobloxUserId)}
                    alt=""
                    className="conversation-inbox-row__avatar"
                  />
                  <span className="conversation-inbox-row__copy">
                    <strong>{summary.operatorDisplayName || summary.operatorUsername}</strong>
                    <small>@{summary.operatorUsername || summary.operatorRobloxUserId}</small>
                    <span>{summary.lastMessage?.text || "Open conversation"}</span>
                  </span>
                  <span className="conversation-inbox-row__meta">
                    <time>{formatRelativeTime(summary.lastMessage?.createdAt || summary.updatedAt)}</time>
                    {summary.unreadCount ? (
                      <b>{summary.unreadCount > 99 ? "99+" : summary.unreadCount}</b>
                    ) : summary.operatorOnline ? <i>Online</i> : <i>Offline</i>}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  const send = async () => {
    const value = text.trim();
    if (!value || !operatorOnline || sending) return;
    await onSend(selectedOperatorId, kind, value, replyTo?.id || null);
    setText("");
    setReplyTo(null);
    setKind("message");
  };

  return (
    <section className="conversations-panel conversations-panel--thread">
      <header className="conversation-thread-header">
        <button type="button" onClick={onShowInbox} aria-label="Back to conversations">
          <ArrowLeft size={16} />
        </button>
        <Avatar src={avatarUrl(selectedOperatorId)} alt="" className="conversation-thread-header__avatar" />
        <div>
          <h3>{operatorDisplayName}</h3>
          <p>@{operatorUsername} · {operatorOnline ? "Online" : "Offline"}</p>
        </div>
      </header>

      <div className="conversation-thread" aria-live="polite">
        {loading ? (
          <div className="conversation-thread__state"><LoaderCircle className="player-action-button__spinner" size={22} /> Loading conversation…</div>
        ) : error ? (
          <div className="conversation-thread__state conversation-thread__state--error"><CircleAlert size={20} /> {error}</div>
        ) : messages.length === 0 ? (
          <div className="conversation-thread__state"><MessageCircle size={22} /> Start the conversation with this operator.</div>
        ) : null}

        {messages.map((message) => {
          const outgoing = message.senderRobloxUserId === actorRobloxUserId;
          const priority = isPriority(message.kind);
          const delivery = deliveryLabel(message);
          const failed = message.deliveryStatus === "failed" || message.deliveryStatus === "expired";
          return (
            <article
              className={`conversation-message${outgoing ? " conversation-message--outgoing" : ""}${priority ? " conversation-message--priority" : ""}`}
              key={message.id}
            >
              <Avatar
                src={avatarUrl(message.senderRobloxUserId)}
                alt=""
                className="conversation-message__avatar"
              />
              <div className="conversation-message__body">
                <header>
                  <strong>
                    {message.senderKind === "dispatcher" ? "🦺 " : ""}
                    {message.senderDisplayName || message.senderUsername || "Unknown"}
                  </strong>
                  <span>{message.kind}</span>
                  <time>{formatRelativeTime(message.createdAt)}</time>
                </header>
                {message.replyTo ? (
                  <blockquote>
                    <strong>{message.replyTo.senderKind === "dispatcher" ? "🦺 " : ""}{message.replyTo.senderUsername || "Message"}</strong>
                    <span>{message.replyTo.text}</span>
                  </blockquote>
                ) : null}
                <p>{message.text}</p>
                <footer>
                  <button type="button" onClick={() => setReplyTo(message)}><Reply size={13} /> Reply</button>
                  {delivery ? (
                    <span className={failed ? "conversation-message__delivery conversation-message__delivery--failed" : "conversation-message__delivery"}>
                      {failed ? <CircleAlert size={12} /> : message.deliveryStatus === "delivered" ? <Check size={12} /> : <Clock3 size={12} />}
                      {delivery}
                    </span>
                  ) : null}
                  {failed ? (
                    <button type="button" onClick={() => void onRetry(message)} disabled={sending}><RotateCcw size={13} /> Retry</button>
                  ) : null}
                </footer>
              </div>
            </article>
          );
        })}
        <div ref={threadEndRef} />
      </div>

      <div className="conversation-composer">
        {replyTo ? (
          <div className="conversation-composer__reply">
            <Reply size={13} />
            <span>Replying to {replyTo.senderDisplayName || replyTo.senderUsername}</span>
            <button type="button" onClick={() => setReplyTo(null)}>Cancel</button>
          </div>
        ) : null}
        <div className="conversation-composer__kind" aria-label="Message priority">
          <button type="button" className={kind === "message" ? "is-active" : ""} onClick={() => setKind("message")}>
            <MessageCircle size={13} /> Message
          </button>
          <button type="button" className={kind === "warning" ? "is-active is-warning" : ""} onClick={() => setKind("warning")}>
            <TriangleAlert size={13} /> Warning
          </button>
        </div>
        <label>
          <span className="sr-only">Message operator</span>
          <textarea
            rows={3}
            maxLength={600}
            value={text}
            disabled={!operatorOnline || sending}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === "Enter") void send();
            }}
            placeholder={operatorOnline ? "Write to the operator…" : "Operator is no longer in Lower Mystic."}
          />
        </label>
        <footer>
          <span>{text.trim().length}/600 · Ctrl+Enter to send</span>
          <button type="button" onClick={() => void send()} disabled={!operatorOnline || sending || text.trim().length === 0}>
            {sending ? <LoaderCircle className="player-action-button__spinner" size={15} /> : <Send size={15} />}
            Send
          </button>
        </footer>
      </div>
    </section>
  );
}
