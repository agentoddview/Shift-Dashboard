import { CheckCircle2, Clock3, Link2, LoaderCircle, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { updateAccountPreferences, type AccountUser } from "../auth";
import {
  DEFAULT_TIME_ZONE,
  formatDateTimeInZone,
  getTimeZoneContextLabel,
  normalizeTimeZone,
} from "../timezone";
import { TimeZonePicker } from "./TimeZonePicker";
import "./AccountSettingsDialog.css";

type AccountSettingsDialogProps = {
  isOpen: boolean;
  user: AccountUser | null;
  theme: "dark" | "light";
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  onManageConnections: () => void;
};

export function AccountSettingsDialog({
  isOpen,
  user,
  theme,
  onClose,
  onSaved,
  onManageConnections,
}: AccountSettingsDialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const initialTimezone = normalizeTimeZone(user?.preferences?.timezone || DEFAULT_TIME_ZONE);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [clock, setClock] = useState(() => new Date());
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    previouslyFocusedRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setTimezone(initialTimezone);
    setError(null);
    setSaved(false);
    window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    const interval = window.setInterval(() => setClock(new Date()), 30_000);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearInterval(interval);
      document.body.style.overflow = previousOverflow;
      previouslyFocusedRef.current?.focus();
    };
  }, [initialTimezone, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSaving) onClose();
      if (event.key !== "Tab" || !panelRef.current) return;
      const controls = [...panelRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex='-1'])")];
      if (!controls.length) return;
      const first = controls[0];
      const last = controls.at(-1)!;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isSaving, onClose]);

  const accountName = user?.displayName || user?.username || "NET account";
  const connectionSummary = useMemo(() => {
    const linked = [
      user?.robloxUserId ? "Roblox" : null,
      user?.discord?.id ? "Discord" : null,
    ].filter(Boolean);
    return linked.length ? `${linked.join(" and ")} linked` : "Finish linking Roblox and Discord";
  }, [user?.discord?.id, user?.robloxUserId]);
  const unchanged = timezone === initialTimezone;

  async function save() {
    if (isSaving || unchanged) return;
    setIsSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateAccountPreferences(timezone);
      await onSaved();
      setSaved(true);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Timezone preference could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }

  if (!isOpen || !user) return null;

  return createPortal(
    <div className={`account-settings-dialog account-settings-dialog--${theme}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button type="button" className="account-settings-dialog__backdrop" aria-label="Close account settings" onClick={() => !isSaving && onClose()} />
      <section ref={panelRef} className="account-settings-dialog__panel">
        <header className="account-settings-dialog__header">
          <div>
            <p>NET account</p>
            <h2 id={titleId}>Time &amp; region</h2>
            <span>One preference for Shift Dashboard and your linked Roblox timetable.</span>
          </div>
          <button ref={closeButtonRef} type="button" onClick={onClose} disabled={isSaving} aria-label="Close account settings"><X /></button>
        </header>

        <div className="account-settings-dialog__body">
          <div className="account-settings-dialog__identity">
            <span className="account-settings-dialog__avatar">
              {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : accountName.slice(0, 1).toUpperCase()}
            </span>
            <span><strong>{accountName}</strong><small>{connectionSummary}</small></span>
            <button type="button" onClick={onManageConnections}><Link2 /> Manage links</button>
          </div>

          <section className="account-settings-dialog__preference" aria-labelledby={`${titleId}-timezone`}>
            <div className="account-settings-dialog__preference-heading">
              <span><Clock3 aria-hidden="true" /></span>
              <div><h3 id={`${titleId}-timezone`}>Display timezone</h3><p>Absolute times across Shifts use this timezone. Scheduled service remains stored in UTC.</p></div>
            </div>
            <TimeZonePicker value={timezone} onChange={(value) => { setTimezone(value); setSaved(false); setError(null); }} theme={theme} ariaLabel="Account display timezone" referenceDate={clock} />
            <div className="account-settings-dialog__preview">
              <small>Current time preview</small>
              <strong>{formatDateTimeInZone(clock, timezone, { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</strong>
              <span>{getTimeZoneContextLabel(timezone, clock)}</span>
            </div>
          </section>

          {error ? <p className="account-settings-dialog__notice is-error" role="alert">{error}</p> : null}
          {saved ? <p className="account-settings-dialog__notice is-success" role="status"><CheckCircle2 /> Timezone saved. Open Shift Dashboard views update immediately.</p> : null}
        </div>

        <footer>
          <button type="button" className="account-settings-dialog__secondary" onClick={onClose} disabled={isSaving}>Done</button>
          <button type="button" className="account-settings-dialog__primary" onClick={() => void save()} disabled={isSaving || unchanged}>
            {isSaving ? <LoaderCircle className="is-spinning" /> : null}
            {isSaving ? "Saving…" : unchanged ? "Saved" : "Save timezone"}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
