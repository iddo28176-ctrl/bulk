"use client";

import { useEffect, useState, useTransition } from "react";
import { setRsvp } from "@/app/actions";

type Status = "going" | "maybe" | "no";
const OPTIONS: { key: Status; emoji: string; label: string }[] = [
  { key: "going", emoji: "💪", label: "Going" },
  { key: "maybe", emoji: "🤔", label: "Maybe" },
  { key: "no", emoji: "😴", label: "Can't" },
];

/** Going / Maybe / Can't, with instant (optimistic) feedback. Tap your answer again to clear it. */
export default function RsvpButtons({
  workoutId,
  mine,
  counts,
  big = false,
}: {
  workoutId: number;
  mine: Status | null;
  counts: Record<Status, number>;
  big?: boolean;
}) {
  const [local, setLocal] = useState<{ mine: Status | null; counts: Record<Status, number> }>({ mine, counts });
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [pop, setPop] = useState<Status | null>(null);

  // keep in sync when the server sends fresh data
  const key = `${mine}|${counts.going}|${counts.maybe}|${counts.no}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setLocal({ mine, counts }), [key]);

  function choose(s: Status) {
    const prev = local;
    const next = { ...prev.counts };
    if (prev.mine) next[prev.mine] -= 1;
    const nowMine = prev.mine === s ? null : s;
    if (nowMine) next[nowMine] += 1;
    setLocal({ mine: nowMine, counts: next });
    setError(undefined);
    if (nowMine) {
      setPop(nowMine);
      setTimeout(() => setPop(null), 450);
    }
    start(async () => {
      const res = await setRsvp(workoutId, s);
      if (res?.error) {
        setLocal(prev);
        setError(res.error);
      }
    });
  }

  return (
    <div className={`rsvp ${big ? "big" : ""}`} aria-busy={pending}>
      {OPTIONS.map((o) => (
        <button
          key={o.key}
          type="button"
          className={`rsvp-btn ${o.key} ${local.mine === o.key ? "on" : ""} ${pop === o.key ? "pop" : ""}`}
          onClick={() => choose(o.key)}
          aria-pressed={local.mine === o.key}
        >
          <span className="rsvp-emoji">{o.emoji}</span>
          <span className="rsvp-label">{o.label}</span>
          <span className="rsvp-count">{local.counts[o.key]}</span>
        </button>
      ))}
      {error && <p className="err full">{error}</p>}
    </div>
  );
}
