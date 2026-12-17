"use client";

import { useRouter } from "next/navigation";
import { deleteWorkout, restoreWorkout } from "@/app/actions";
import { hideWorkout, unhideWorkout, useHiddenWorkouts } from "@/lib/optimistic";
import { useToast } from "./ui/Toast";

/** Host-only: delete at once, leave the page, offer Undo. */
export function DeleteWorkoutButton({ id, title }: { id: number; title: string }) {
  const router = useRouter();
  const toast = useToast();

  async function remove() {
    hideWorkout(id);
    router.push("/workouts");
    try {
      const res = await deleteWorkout(id);
      if (res?.error) throw new Error(res.error);
      toast.info(`Deleted “${title}”`, { action: { label: "Undo", run: () => void undo() } });
    } catch (e) {
      unhideWorkout(id);
      router.refresh();
      toast.error(`Couldn't delete “${title}”. ${e instanceof Error ? e.message : "It's still posted."}`, {
        action: { label: "Try again", run: () => void remove() },
      });
    }
  }

  async function undo() {
    try {
      const res = await restoreWorkout(id);
      if (res?.error) throw new Error(res.error);
      unhideWorkout(id);
      router.refresh();
    } catch {
      toast.error(`Couldn't bring back “${title}”.`, { action: { label: "Try again", run: () => void undo() } });
    }
  }

  return (
    <button type="button" className="ghost small" onClick={remove}>
      🗑 Delete workout
    </button>
  );
}

/** Hides a workout that was just deleted in this tab, even if the list is a stale copy. */
export function HideIfRemoved({ id, children }: { id: number; children: React.ReactNode }) {
  const hidden = useHiddenWorkouts();
  return hidden.has(id) ? null : <>{children}</>;
}
