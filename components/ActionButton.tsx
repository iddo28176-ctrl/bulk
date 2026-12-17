"use client";

import { useRef, useState } from "react";
import { Button } from "./ui/Button";
import { useToast } from "./ui/Toast";
import { useAction } from "@/lib/useAction";

type Result = { error?: string; ok?: string } | undefined;

/**
 * One tap → one server action, with pressed/busy/done states.
 * `confirm` makes it a two-tap button ("Tap again to leave") for things that are hard to undo.
 * Failures show as a toast, since the button may disappear once the page refreshes.
 */
export default function ActionButton({
  action,
  children,
  busyLabel,
  doneLabel,
  confirm,
  className = "ghost small",
}: {
  action: () => Promise<Result>;
  children: React.ReactNode;
  busyLabel?: string;
  doneLabel?: string;
  confirm?: string;
  className?: string;
}) {
  const toast = useToast();
  const [armed, setArmed] = useState(false);
  const timer = useRef<number>(undefined);
  const { run, busy, done } = useAction(async () => {
    const res = await action();
    if (res?.error) throw new Error(res.error);
    return res;
  });

  async function onClick() {
    if (confirm && !armed) {
      setArmed(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setArmed(false), 3500);
      return;
    }
    setArmed(false);
    try {
      await run();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  }

  return (
    <Button
      className={`${className}${armed ? " armed" : ""}`}
      busy={busy}
      done={done}
      busyLabel={busyLabel}
      doneLabel={doneLabel}
      onClick={onClick}
    >
      {armed ? confirm : children}
    </Button>
  );
}
