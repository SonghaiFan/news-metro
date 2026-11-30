"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { LABEL, LEAD, COMPACT_PRIMARY_ACTION, COMPACT_SECONDARY_ACTION, DANGER_ACTION, TITLE } from "@/components/ui";

const UIFeedbackContext = createContext(null);

function ConfirmationDialog({ confirmation, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog?.open) dialog?.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return <dialog
    ref={dialogRef}
    className={`ui-confirmation-dialog m-auto w-[min(29rem,calc(100%-2rem))] max-w-none rounded-[3px] border-0 bg-panel p-0 font-sans text-ink shadow-popover backdrop:bg-black/25 backdrop:backdrop-blur-sm tone-${confirmation.tone}`}
    aria-labelledby="ui-confirmation-title"
    aria-describedby="ui-confirmation-message"
    onCancel={(event) => {
      event.preventDefault();
      onClose(false);
    }}
    onClick={(event) => {
      if (event.target === event.currentTarget) onClose(false);
    }}
  >
    <div className="ui-confirmation-card border-0 bg-panel p-7 shadow-none">
      <h2 id="ui-confirmation-title" className={`${TITLE} mt-1.5`}>{confirmation.title}</h2>
      <p id="ui-confirmation-message" className={`${LEAD} mt-3`}>{confirmation.message}</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className={`${COMPACT_SECONDARY_ACTION}`} onClick={() => onClose(false)}>
          {confirmation.cancelLabel}
        </button>
        <button type="button" className={`${confirmation.tone === "danger" ? DANGER_ACTION : COMPACT_PRIMARY_ACTION}`} onClick={() => onClose(true)}>
          {confirmation.confirmLabel}
        </button>
      </div>
    </div>
  </dialog>;
}

export function UIFeedbackProvider({ children }) {
  const [confirmation, setConfirmation] = useState(null);
  const [toasts, setToasts] = useState([]);
  const confirmationRef = useRef(null);
  const toastSequenceRef = useRef(0);
  const toastTimersRef = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) window.clearTimeout(timer);
    toastTimersRef.current.delete(id);
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  // Error prevention: a reversible action shows an Undo in the toast instead
  // of asking for confirmation up front.
  const toast = useCallback((message, {
    id = null,
    tone = "info",
    duration = 3_500,
    action = null,
  } = {}) => {
    const toastId = id ?? `toast-${toastSequenceRef.current += 1}`;
    const existingTimer = toastTimersRef.current.get(toastId);
    if (existingTimer) window.clearTimeout(existingTimer);
    setToasts((current) => [
      ...current.filter((entry) => entry.id !== toastId),
      { id: toastId, message, tone, action },
    ]);
    if (duration > 0) {
      toastTimersRef.current.set(toastId, window.setTimeout(() => {
        toastTimersRef.current.delete(toastId);
        setToasts((current) => current.filter((entry) => entry.id !== toastId));
      }, duration));
    } else {
      toastTimersRef.current.delete(toastId);
    }
    return toastId;
  }, []);

  const confirm = useCallback(({
    title,
    message,
    confirmLabel = "Confirm",
    cancelLabel = "Cancel",
    tone = "danger",
  }) => new Promise((resolve) => {
    const previous = confirmationRef.current;
    if (previous) previous.resolve(false);
    const next = {
      id: `confirmation-${Date.now()}`,
      title,
      message,
      confirmLabel,
      cancelLabel,
      tone,
      resolve,
      returnFocus: document.activeElement,
    };
    confirmationRef.current = next;
    setConfirmation(next);
  }), []);

  const closeConfirmation = useCallback((accepted) => {
    const current = confirmationRef.current;
    if (!current) return;
    confirmationRef.current = null;
    setConfirmation(null);
    current.resolve(accepted);
    window.requestAnimationFrame(() => current.returnFocus?.focus?.());
  }, []);

  useEffect(() => () => {
    confirmationRef.current?.resolve(false);
    toastTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    toastTimersRef.current.clear();
  }, []);

  return <UIFeedbackContext.Provider value={{ confirm, dismissToast, toast }}>
    {children}
    {confirmation ? <ConfirmationDialog
      key={confirmation.id}
      confirmation={confirmation}
      onClose={closeConfirmation}
    /> : null}
    <section className="ui-toast-region" aria-label="Notifications" aria-live="polite">
      {toasts.map((entry) => <div
        className={`ui-toast rounded-[3px] border border-line bg-panel font-sans text-ink shadow-popover tone-${entry.tone}`}
        key={entry.id}
        role={entry.tone === "error" ? "alert" : "status"}
      >
        <span className="min-w-0 flex-1 text-[0.74rem] leading-snug">{entry.message}</span>
        {entry.action ? <button
          type="button"
          className="shrink-0 border-0 bg-transparent text-[0.66rem] font-bold tracking-[0.05em] uppercase underline underline-offset-4"
          onClick={() => {
            dismissToast(entry.id);
            entry.action.onClick?.();
          }}
        >{entry.action.label}</button> : null}
        <button
          type="button"
          className="shrink-0 border-0 bg-transparent text-[0.9rem] leading-none opacity-70 hover:opacity-100"
          aria-label="Dismiss notification"
          onClick={() => dismissToast(entry.id)}
        >×</button>
      </div>)}
    </section>
  </UIFeedbackContext.Provider>;
}

export function useUIFeedback() {
  const feedback = useContext(UIFeedbackContext);
  if (!feedback) throw new Error("useUIFeedback must be used inside UIFeedbackProvider.");
  return feedback;
}
