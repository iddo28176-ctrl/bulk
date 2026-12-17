"use client";

import { useState } from "react";
import Figure from "./Figure";
import type { Parts } from "@/lib/creations-shared";
import type { FigureStyle } from "@/lib/figure";

/** Scrub through every weigh-in (plus the goal) and watch the figure morph. */
export default function FigureTimeline({
  style,
  points,
  heightCm,
  goal,
  crown,
  parts,
}: {
  style: FigureStyle;
  points: { date: string; weight: number }[];
  heightCm: number | null;
  goal: number | null;
  crown?: boolean;
  parts?: Parts;
}) {
  const steps = [
    ...points.map((p) => ({ label: p.date, weight: p.weight })),
    ...(goal != null ? [{ label: "Goal", weight: goal }] : []),
  ];
  const nowIdx = Math.max(0, points.length - 1);
  const [i, setI] = useState(nowIdx);
  if (steps.length === 0) {
    return <Figure style={style} parts={parts} weightKg={null} heightCm={heightCm} size={260} crown={crown} />;
  }
  const cur = steps[Math.min(i, steps.length - 1)];
  const start = steps[0].weight;
  const diff = cur.weight - start;

  return (
    <div className="timeline">
      <div className="stage big">
        <Figure style={style} parts={parts} weightKg={cur.weight} heightCm={heightCm} size={280} crown={crown && i === nowIdx} />
      </div>
      <div className="timeline-info">
        <strong>{cur.weight.toFixed(1)} kg</strong>
        <span className="muted">
          {cur.label === "Goal" ? "🎯 Goal" : cur.label}
          {i > 0 && ` · ${diff > 0 ? "+" : ""}${diff.toFixed(1)} kg since day 1`}
        </span>
      </div>
      {steps.length > 1 && (
        <>
          <input
            type="range"
            className="scrub"
            min={0}
            max={steps.length - 1}
            value={i}
            onChange={(e) => setI(Number(e.target.value))}
            aria-label="Time travel"
          />
          <div className="row-btns">
            <button type="button" className="ghost small" onClick={() => setI(0)}>
              Day 1
            </button>
            <button type="button" className="ghost small" onClick={() => setI(nowIdx)}>
              Now
            </button>
            {goal != null && (
              <button type="button" className="ghost small" onClick={() => setI(steps.length - 1)}>
                Goal
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
