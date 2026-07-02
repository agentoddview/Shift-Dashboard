import { useEffect } from "react";
import { SFSymbol } from "./SFSymbol";

type ConfirmActionDialogProps = {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  isPending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmActionDialog({
  isOpen,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "primary",
  isPending = false,
  onConfirm,
  onClose,
}: ConfirmActionDialogProps) {
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPending) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isPending, onClose]);

  if (!isOpen) return null;

  const confirmClasses =
    tone === "danger"
      ? "bg-red-500 text-white hover:bg-red-400 focus-visible:ring-red-300"
      : "bg-action text-white hover:bg-action-focus focus-visible:ring-action-focus";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
      aria-describedby="confirm-action-description"
    >
      <button
        className="absolute inset-0 cursor-default bg-black/68 backdrop-blur-sm"
        type="button"
        aria-label="Close confirmation"
        disabled={isPending}
        onClick={onClose}
      />

      <div className="relative w-full max-w-md overflow-hidden rounded-lg border border-white/10 bg-[#090f1b]/95 text-white shadow-photo backdrop-blur-xl">
        <div className="border-b border-white/10 px-5 py-4">
          <div className="flex items-start gap-4">
            <span
              className={[
                "mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border",
                tone === "danger"
                  ? "border-red-300/24 bg-red-400/10 text-red-100"
                  : "border-action/30 bg-action/16 text-action-dark",
              ].join(" ")}
              aria-hidden="true"
            >
              <SFSymbol name={tone === "danger" ? "info.circle" : "checkmark"} className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 id="confirm-action-title" className="text-xl font-semibold tracking-normal">
                {title}
              </h2>
              <p id="confirm-action-description" className="mt-2 text-sm leading-6 text-white/68">
                {description}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-3 px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/14 bg-white/8 px-5 text-[17px] font-normal text-white outline-none transition duration-200 hover:border-white/24 hover:bg-white/12 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-action-focus"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className={[
              "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-[17px] font-normal outline-none transition duration-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-black",
              confirmClasses,
            ].join(" ")}
          >
            {isPending ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
