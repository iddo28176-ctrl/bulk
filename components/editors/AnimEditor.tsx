"use client";

import { useState } from "react";
import PoseEditor from "./PoseEditor";
import { AnimatedFigure } from "../Figure";
import type { FigureStyle } from "@/lib/figure";
import { SPEEDS, type Anim, type Parts, type Speed } from "@/lib/creations-shared";
import type { Pose } from "@/lib/rig";

const MAX = 5;

/** Up to 5 poses that loop, with smooth in-betweens. */
export default function AnimEditor({
  value,
  onChange,
  style,
  parts,
  weightKg,
  heightCm,
  savedPoses,
}: {
  value: Anim;
  onChange: (a: Anim) => void;
  style: FigureStyle;
  parts: Parts;
  weightKg: number | null;
  heightCm: number | null;
  savedPoses: { id: number; name: string; pose: Pose }[];
}) {
  const [sel, setSel] = useState(0);
  const [playing, setPlaying] = useState(false);
  const frames = value.frames;
  const setFrames = (f: Pose[]) => onChange({ ...value, frames: f });

  function move(dir: -1 | 1) {
    const j = sel + dir;
    if (j < 0 || j >= frames.length) return;
    const f = [...frames];
    [f[sel], f[j]] = [f[j], f[sel]];
    setFrames(f);
    setSel(j);
  }

  return (
    <div className="anim-editor">
      <div className="frame-strip">
        {frames.map((_, i) => (
          <button key={i} type="button" className={`frame-chip ${i === sel && !playing ? "on" : ""}`} onClick={() => { setSel(i); setPlaying(false); }}>
            {i + 1}
          </button>
        ))}
        {frames.length < MAX && (
          <button
            type="button"
            className="frame-chip add"
            onClick={() => {
              setFrames([...frames, { ...frames[sel] }]);
              setSel(frames.length);
              setPlaying(false);
            }}
            title="Add a frame (copies the selected one)"
          >
            ＋
          </button>
        )}
        <span className="frame-actions">
          <button type="button" className="ghost small" onClick={() => move(-1)} disabled={sel === 0} aria-label="Move frame left">
            ◀
          </button>
          <button type="button" className="ghost small" onClick={() => move(1)} disabled={sel === frames.length - 1} aria-label="Move frame right">
            ▶
          </button>
          <button
            type="button"
            className="ghost small"
            disabled={frames.length <= 2}
            onClick={() => {
              setFrames(frames.filter((_, i) => i !== sel));
              setSel(Math.max(0, sel - 1));
            }}
          >
            Delete frame
          </button>
        </span>
      </div>

      <div className="tool-row wrap">
        <span className="field-label">Speed</span>
        <div className="seg">
          {(Object.keys(SPEEDS) as Speed[]).map((s) => (
            <button key={s} type="button" className={value.speed === s ? "on" : ""} onClick={() => onChange({ ...value, speed: s })}>
              {s === "slow" ? "🐢 Slow" : s === "normal" ? "Normal" : "⚡ Fast"}
            </button>
          ))}
        </div>
        <button type="button" className={`btn small ${playing ? "armed" : ""}`} onClick={() => setPlaying((p) => !p)}>
          {playing ? "⏸ Stop preview" : "▶ Play preview"}
        </button>
        {savedPoses.length > 0 && !playing && (
          <select
            value=""
            onChange={(e) => {
              const p = savedPoses.find((x) => String(x.id) === e.target.value);
              if (!p) return;
              const f = [...frames];
              f[sel] = { ...p.pose };
              setFrames(f);
            }}
            aria-label="Use a saved pose for this frame"
          >
            <option value="">Use a saved pose for frame {sel + 1}…</option>
            {savedPoses.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {playing ? (
        <div className="editor">
          <div className="draw-stage play">
            <div className="draw-guide solid">
              <AnimatedFigure style={style} parts={{ ...parts, pose: undefined }} weightKg={weightKg} heightCm={heightCm} size={440} animate={false} anim={value} />
            </div>
          </div>
        </div>
      ) : (
        <PoseEditor
          pose={frames[sel]}
          onChange={(p) => {
            const f = [...frames];
            f[sel] = p;
            setFrames(f);
          }}
          style={style}
          parts={parts}
          weightKg={weightKg}
          heightCm={heightCm}
          compact
        />
      )}
    </div>
  );
}
