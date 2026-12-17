"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny client store for the signed-in user's own weigh-ins that the server
 * hasn't confirmed yet, so the chart and history update the instant you tap.
 * Server truth replaces these as soon as it arrives.
 */
type Snap = { added: ReadonlyMap<string, number>; removed: ReadonlySet<string> };

const added = new Map<string, number>();
const removed = new Set<string>();
const listeners = new Set<() => void>();
let snap: Snap = { added: new Map(), removed: new Set() };
const EMPTY: Snap = { added: new Map(), removed: new Set() };

const emit = () => {
  snap = { added: new Map(added), removed: new Set(removed) };
  listeners.forEach((l) => l());
};

export const optimisticAdd = (date: string, weight: number) => {
  removed.delete(date);
  added.set(date, weight);
  emit();
};
export const optimisticRemove = (date: string) => {
  added.delete(date);
  removed.add(date);
  emit();
};
/** Forget what we assumed about a date (after the server answered, or to revert). */
export const optimisticClear = (date: string) => {
  added.delete(date);
  removed.delete(date);
  emit();
};

export function useMyPending(): Snap {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snap,
    () => EMPTY,
  );
}

export function applyPending<P extends { date: string; weight: number }>(points: P[], p: Snap): { date: string; weight: number }[] {
  if (p.added.size === 0 && p.removed.size === 0) return points;
  const map = new Map(points.map((x) => [x.date, x.weight]));
  for (const d of p.removed) map.delete(d);
  for (const [d, w] of p.added) map.set(d, w);
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, weight]) => ({ date, weight }));
}

/** Workouts deleted in this tab: hidden from any stale list until the page refreshes. */
const removingWorkouts = new Set<number>();
let wSnap: ReadonlySet<number> = new Set();
const wListeners = new Set<() => void>();
const wEmit = () => {
  wSnap = new Set(removingWorkouts);
  wListeners.forEach((l) => l());
};
export const hideWorkout = (id: number) => {
  removingWorkouts.add(id);
  wEmit();
};
export const unhideWorkout = (id: number) => {
  removingWorkouts.delete(id);
  wEmit();
};
export const useHiddenWorkouts = () =>
  useSyncExternalStore(
    (l) => {
      wListeners.add(l);
      return () => wListeners.delete(l);
    },
    () => wSnap,
    () => new Set<number>(),
  );
