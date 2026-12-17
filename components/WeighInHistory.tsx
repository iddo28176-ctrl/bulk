"use client";

import { useState } from "react";
import { deleteWeighIn, restoreWeighIn } from "@/app/actions";
import { applyPending, optimisticAdd, optimisticClear, optimisticRemove, useMyPending } from "@/lib/optimistic";
import { useToast } from "./ui/Toast";

const pretty = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Your recent weigh-ins. Deleting is instant with an Undo toast; if the
 * server fails, the row comes back and an error toast offers Try again.
 */
export default function WeighInHistory({ points }: { points: { date: string; weight: number }[] }) {
  const pending = useMyPending();
  const toast = useToast();
  const shown = applyPending(points, pending);
  const [all, setAll] = useState(false);
  const LIMIT = 8;

  async function remove(date: string, weight: number) {
    optimisticRemove(date);
    try {
      const res = await deleteWeighIn(date);
      if (res?.error) throw new Error(res.error);
      toast.info(`Deleted ${weight.toFixed(1)} kg from ${pretty(date)}`, {
        action: { label: "Undo", run: () => void undo(date, weight) },
      });
    } catch {
      toast.error(`Couldn't delete ${pretty(date)}. It's back in your list.`, {
        action: { label: "Try again", run: () => void remove(date, weight) },
      });
    } finally {
      optimisticClear(date);
    }
  }

  async function undo(date: string, weight: number) {
    // put it straight back on screen, then on the server
    optimisticAdd(date, weight);
    try {
      const res = await restoreWeighIn(date, weight);
      if (res?.error) throw new Error(res.error);
    } catch {
      toast.error(`Couldn't restore ${pretty(date)}.`, { action: { label: "Try again", run: () => void undo(date, weight) } });
    } finally {
      optimisticClear(date);
    }
  }

  if (shown.length === 0) return <p className="muted">No weigh-ins yet. Log your first one above.</p>;

  return (
    <>
    <ul className="history">
      {[...shown]
        .reverse()
        .slice(0, all ? undefined : LIMIT)
        .map((p) => (
          <li key={p.date} className={pending.added.has(p.date) ? "fresh" : ""}>
            <span>{pretty(p.date)}</span>
            <strong>{p.weight.toFixed(1)} kg</strong>
            <button
              type="button"
              className="ghost small"
              aria-label={`Delete ${pretty(p.date)}`}
              onClick={() => remove(p.date, p.weight)}
            >
              ✕
            </button>
          </li>
        ))}
    </ul>
    {shown.length > LIMIT && (
      <button type="button" className="ghost small show-more" onClick={() => setAll((v) => !v)}>
        {all ? "Show fewer" : `Show all ${shown.length}`}
      </button>
    )}
    </>
  );
}
