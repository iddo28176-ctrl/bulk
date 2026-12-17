"use client";

import { useActionState, useEffect, useState } from "react";
import { createWorkout } from "@/app/actions";
import { Button } from "./ui/Button";

const IDEAS = ["Push day 💥", "Leg day (no skipping) 🦵", "Back & biceps", "Full body blast", "Morning run 🏃", "Beach workout 🏖️"];

/** "YYYY-MM-DDTHH:mm" for a datetime-local input, in the user's own timezone. */
function localInputValue(d: Date) {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 16);
}

export default function NewWorkoutForm() {
  const [state, action, pending] = useActionState(createWorkout, undefined);
  const [when, setWhen] = useState("");
  const [title, setTitle] = useState("");

  useEffect(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(18, 0, 0, 0); // default: tomorrow at 18:00
    setWhen(localInputValue(d));
  }, []);

  // datetime-local has no timezone, so convert to a real instant here, in the browser
  const iso = when ? new Date(when).toISOString() : "";

  return (
    <form action={action} className="stack">
      <label>
        Name
        <input
          name="title"
          maxLength={60}
          required
          placeholder="Leg day (no skipping)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <div className="chips">
        {IDEAS.map((t) => (
          <button key={t} type="button" className="chip" onClick={() => setTitle(t)}>
            {t}
          </button>
        ))}
      </div>
      <label>
        Description
        <textarea
          name="description"
          maxLength={600}
          rows={3}
          placeholder="Squats, RDLs, lunges. Bring chalk. Shawarma after 🌯"
        />
      </label>
      <div className="two-col">
        <label>
          When
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
        </label>
        <label>
          Where <span className="opt">(optional)</span>
          <input name="location" maxLength={60} placeholder="Gym on Herzl St" />
        </label>
      </div>
      <input type="hidden" name="starts_at" value={iso} />
      {state?.error && <p className="err">{state.error}</p>}
      <Button type="submit" busy={pending} disabled={!iso} busyLabel="Posting…">
        Post workout
      </Button>
    </form>
  );
}
