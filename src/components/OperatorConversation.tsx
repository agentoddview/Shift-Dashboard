import {
  Check,
  CircleAlert,
  Clock3,
  LoaderCircle,
  MessageCircle,
  Reply,
  RotateCcw,
  Send,
  Siren,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ShiftConversationMessage } from "../shifts";
import { formatRelativeTime } from "../utils/relativeTime";
import { Avatar } from "./Avatar";

type OperatorConversationProps = {
  messages: ShiftConversationMessage[];
  operatorRobloxUserId: number;
  loading: boolean;
  loadingHistory: boolean;
  hasMore: boolean;
  error: string | null;
  sending: boolean;
  canSend: boolean;
  avatarUrl: (userId: number) => string;
  onLoadHistory: () => void;
  onSend: (input: {
    kind: "message" | "alert";
    text: string;
    replyToMessageId?: number | null;
    clientMessageId?: string;
  }) => Promise<void>;
  onRetry: (message: ShiftConversationMessage) => Promise<void>;
};

function priority(message: ShiftConversationMessage) {
  return message.kind === "warning" || message.kind === "alert";
}

function delivery(message: ShiftConversationMessage) {
  if (message.senderKind !== "operator") return null;
  if (message.deliveryStatus === "delivered") return "Delivered";
  if (message.deliveryStatus === "stored") return "Sent";
  if (message.deliveryStatus === "queued") return "Queued";
  if (message.deliveryStatus === "failed") return message.deliveryError || "Failed";
  if (message.deliveryStatus === "expired") return "Expired";
  return "Sending";
}

export function OperatorConversation({
  messages,
  operatorRobloxUserId,
  loading,
  loadingHistory,
  hasMore,
  error,
  sending,
  canSend,
  avatarUrl,
  onLoadHistory,
  onSend,
  onRetry,
}: OperatorConversationProps) {
  const [kind, setKind] = useState<"message" | "alert">("message");
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<ShiftConversationMessage | null>(null);
  const [draftClientMessageId, setDraftClientMessageId] = useState(() => crypto.randomUUID());
  const endRef = useRef<HTMLDivElement | null>(null);
  const didInitialScroll = useRef(false);
  const attemptedDraftRef = useRef<string | null>(null);

  useEffect(() => {
    if (loading || didInitialScroll.current) return;
    didInitialScroll.current = true;
    endRef.current?.scrollIntoView({ block: "end" });
  }, [loading]);

  async function submit() {
    const value = text.trim();
    if (!value || !canSend || sending) return;
    const fingerprint = JSON.stringify([kind, value, replyTo?.id ?? null]);
    const clientMessageId = attemptedDraftRef.current && attemptedDraftRef.current !== fingerprint
      ? crypto.randomUUID()
      : draftClientMessageId;
    if (clientMessageId !== draftClientMessageId) setDraftClientMessageId(clientMessageId);
    attemptedDraftRef.current = fingerprint;
    try {
      await onSend({ kind, text: value, replyToMessageId: replyTo?.id ?? null, clientMessageId });
      setText("");
      setReplyTo(null);
      setKind("message");
      setDraftClientMessageId(crypto.randomUUID());
      attemptedDraftRef.current = null;
      window.requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" }));
    } catch {
      // Keep both the draft and idempotency key intact so the operator can retry safely.
    }
  }

  return (
    <section className="operator-conversation" aria-label="Conversation with Dispatch">
      <header className="operator-section-heading">
        <div><span>Shared shift thread</span><h2>Dispatch conversation</h2></div>
        <p>Every dispatcher on this shift stays in the same conversation.</p>
      </header>

      <div className="operator-conversation__thread" aria-live="polite">
        {hasMore ? (
          <button className="operator-conversation__history" type="button" disabled={loadingHistory} onClick={onLoadHistory}>
            {loadingHistory ? <LoaderCircle className="is-spinning" /> : <Clock3 />}
            {loadingHistory ? "Loading…" : "Load earlier messages"}
          </button>
        ) : null}
        {loading ? <div className="operator-conversation__empty"><LoaderCircle className="is-spinning" /> Loading conversation…</div> : null}
        {!loading && error ? <div className="operator-conversation__empty is-error"><CircleAlert />{error}</div> : null}
        {!loading && !error && messages.length === 0 ? (
          <div className="operator-conversation__empty"><MessageCircle /><strong>No messages yet</strong><span>Contact Dispatch if you need assistance.</span></div>
        ) : null}
        {messages.map((message) => {
          const outgoing = message.senderRobloxUserId === operatorRobloxUserId;
          const isPriority = priority(message);
          const status = delivery(message);
          const failed = message.deliveryStatus === "failed" || message.deliveryStatus === "expired";
          return (
            <article className={`operator-message${outgoing ? " is-outgoing" : ""}${isPriority ? " is-priority" : ""}`} key={message.id}>
              <Avatar src={avatarUrl(message.senderRobloxUserId)} alt="" className="operator-message__avatar" />
              <div className="operator-message__body">
                <header>
                  <strong>{message.senderKind === "dispatcher" ? "🦺 " : ""}{message.senderDisplayName || message.senderUsername || "Unknown"}</strong>
                  <span>{message.kind === "warning" ? "Warning" : message.kind === "alert" ? "Alert" : "Message"}</span>
                  <time>{formatRelativeTime(message.createdAt)}</time>
                </header>
                {message.replyTo ? <blockquote><b>{message.replyTo.senderKind === "dispatcher" ? "🦺 " : ""}{message.replyTo.senderUsername || "Message"}</b><span>{message.replyTo.text}</span></blockquote> : null}
                <p>{message.text}</p>
                <footer>
                  <button type="button" onClick={() => setReplyTo(message)}><Reply /> Reply</button>
                  {status ? <span className={failed ? "is-failed" : ""}>{failed ? <CircleAlert /> : message.deliveryStatus === "delivered" || message.deliveryStatus === "stored" ? <Check /> : <Clock3 />}{status}</span> : null}
                  {failed ? <button type="button" disabled={sending} onClick={() => void onRetry(message)}><RotateCcw /> Retry</button> : null}
                </footer>
              </div>
            </article>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="operator-conversation__composer">
        {replyTo ? <div className="operator-conversation__reply"><Reply /><span>Replying to {replyTo.senderDisplayName || replyTo.senderUsername || "message"}</span><button type="button" aria-label="Cancel reply" onClick={() => setReplyTo(null)}><X /></button></div> : null}
        <div className="operator-conversation__kinds" aria-label="Message priority">
          <button type="button" className={kind === "message" ? "is-active" : ""} onClick={() => setKind("message")}><MessageCircle /> Message</button>
          <button type="button" className={kind === "alert" ? "is-active is-alert" : ""} onClick={() => setKind("alert")}><Siren /> Alert</button>
        </div>
        <label>
          <span className="sr-only">Message Dispatch</span>
          <textarea
            rows={4}
            maxLength={600}
            value={text}
            disabled={!canSend || sending}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === "Enter") void submit();
            }}
            placeholder={canSend ? "Write to Dispatch…" : "Join Lower Mystic as a Bus Operator to send messages."}
          />
        </label>
        <footer><span>{text.trim().length}/600 · Ctrl+Enter to send</span><button type="button" disabled={!canSend || sending || !text.trim()} onClick={() => void submit()}>{sending ? <LoaderCircle className="is-spinning" /> : <Send />}Send</button></footer>
      </div>
    </section>
  );
}

export default OperatorConversation;
