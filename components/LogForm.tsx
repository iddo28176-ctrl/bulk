"use client";

import { useEffect, useRef, useState } from "react";
import { logWeight } from "@/app/actions";
import { Button } from "./ui/Button";
import { useAction } from "@/lib/useAction";
import { optimisticAdd, optimisticClear } from "@/lib/optimistic";

/** Today's date in the user's own timezone, as YYYY-MM-DD. */
function localToday() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

/**
 * Logging is optimistic: the dot lands on the chart and the row in your
 * history the moment you tap. If the server refuses, both are taken back and
 * the reason shows right here.
 */
export default function LogForm() {
  const [date, setDate] = useState("");
  const [error, setError] = useState<string>();
  const weightRef = useRef<HTMLInputElement>(null);
  const { run, busy, done } = useAction(async (fd: FormData) => {
    const res = await logWeight(undefined, fd);
    if (res?.error) throw new Error(res.error);
    return res;
  });

  useEffect(() => setDate(localToday()), []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const w = Number(String(fd.get("weight") ?? "").replace(",", "."));
    const d = String(fd.get("date") ?? "");
    setError(undefined);
    if (!Number.isFinite(w) || w < 30 || w > 300) return setError("Weight should be between 30 and 300 kg");
    optimisticAdd(d, w); // chart + history update now
    if (weightRef.current) weightRef.current.value = "";
    try {
      await run(fd);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't log that. Try again.");
      if (weightRef.current) weightRef.current.value = String(w);
    } finally {
      optimisticClear(d); // server truth (or nothing) takes over
    }
  }

  return (
    <form onSubmit={onSubmit} className="logform" noValidate>
      <label>
        Weight (kg)
        <input
          ref={weightRef}
          name="weight"
          type="number"
          inputMode="decimal"
          step="0.1"
          min="30"
          max="300"
          placeholder="72.4"
          required
        />
      </label>
      <label>
        Date
        <input name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      <Button type="submit" busy={busy} done={done} busyLabel="Logging…" doneLabel="Logged">
        Log it
      </Button>
      {error && <p className="err full">{error}</p>}
    </form>
  );
}
