"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

/**
 * Toasts are used for two things only: Undo after a delete, and errors for
 * things that are no longer on screen. Success elsewhere is shown in place.
 */
type Tone = "ok" | "info" | "bad";
type ToastAction = { label: string; run: () => void };
type Toast = { id: number; tone: Tone; message: React.ReactNode; action?: ToastAction; leaving: boolean };
type Opts = { action?: ToastAction };
export type ToastApi = Record<"success" | "info" | "error", (message: React.ReactNode, options?: Opts) => void>;

const MAX = 3;
const STAY_MS = 5000; // long enough to reach Undo
const LEAVE_MS = 160;

const noop = () => undefined;
const ToastContext = createContext<ToastApi>({ success: noop, info: noop, error: noop });
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((all) => all.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), LEAVE_MS);
  }, []);

  const push = useCallback((tone: Tone, message: React.ReactNode, action?: ToastAction) => {
    const id = nextId.current++;
    setToasts((all) => [...all, { id, tone, message, action, leaving: false }].slice(-MAX));
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (m, o) => push("ok", m, o?.action),
      info: (m, o) => push("info", m, o?.action),
      error: (m, o) => push("bad", m, o?.action),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <section className="toast-region" aria-label="Notifications" aria-live="polite">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </section>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const sticky = toast.tone === "bad";

  useEffect(() => {
    if (sticky || paused || toast.leaving) return;
    const timer = window.setTimeout(() => onDismiss(toast.id), STAY_MS);
    return () => window.clearTimeout(timer);
  }, [sticky, paused, toast.leaving, toast.id, onDismiss]);

  return (
    <div
      className={`toast toast-${toast.tone}${toast.leaving ? " toast-leaving" : ""}`}
      role={sticky ? "alert" : "status"}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="toast-text">{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            onDismiss(toast.id);
            toast.action?.run();
          }}
        >
          {toast.action.label}
        </button>
      )}
      <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => onDismiss(toast.id)}>
        ×
      </button>
    </div>
  );
}
