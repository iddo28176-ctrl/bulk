"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { logWeight } from "@/app/actions";

/** Today's date in the user's own timezone, as YYYY-MM-DD. */
function localToday() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

export default function LogForm() {
  const [state, action, pending] = useActionState(logWeight, undefined);
  const [date, setDate] = useState("");
  const weightRef = useRef<HTMLInputElement>(null);

  useEffect(() => setDate(localToday()), []);
  useEffect(() => {
    if (state?.ok && weightRef.current) weightRef.current.value = "";
  }, [state]);

  return (
    <form action={action} className="logform">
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
      <button className="btn" disabled={pending}>
        {pending ? "…" : "Log it"}
      </button>
      {state?.error && <p className="err full">{state.error}</p>}
      {state?.ok && <p className="ok full">{state.ok}</p>}
    </form>
  );
}
