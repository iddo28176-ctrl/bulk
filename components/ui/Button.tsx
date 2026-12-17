"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <svg className="spin" width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2.4" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function DoneCheck({ size = 16 }: { size?: number }) {
  return (
    <svg className="pop" width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m3.5 8.4 3 3 6-6.6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  busy?: boolean;
  done?: boolean;
  busyLabel?: React.ReactNode;
  doneLabel?: React.ReactNode;
};

/**
 * A button that always answers: it sinks when pressed (CSS), shows a spinner
 * and an "-ing" label while working, and a check when done. Its width is held
 * while busy/done so neighbours don't jump.
 */
export function Button({
  busy = false,
  done = false,
  busyLabel,
  doneLabel,
  disabled,
  children,
  type = "button",
  className = "btn",
  ...rest
}: ButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const restWidth = useRef(0);
  const held = busy || done;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (held) {
      if (restWidth.current) el.style.minWidth = `${restWidth.current}px`;
    } else {
      el.style.minWidth = "";
      restWidth.current = el.offsetWidth;
    }
  }, [held]);

  return (
    <button
      ref={ref}
      type={type}
      className={className}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {busy ? (
        <>
          <Spinner />
          {busyLabel ?? children}
        </>
      ) : done ? (
        <>
          <DoneCheck />
          {doneLabel ?? children}
        </>
      ) : (
        children
      )}
    </button>
  );
}

/** True for a moment (1.2s) each time `signal` changes to a new truthy value. */
export function useDoneFlash(signal: unknown, ms = 1200) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!signal) return;
    setDone(true);
    const t = window.setTimeout(() => setDone(false), ms);
    return () => window.clearTimeout(t);
  }, [signal, ms]);
  return done;
}
