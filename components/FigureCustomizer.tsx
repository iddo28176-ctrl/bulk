"use client";

import { useActionState, useState } from "react";
import { updateFigure } from "@/app/actions";
import BulkFigure from "./BulkFigure";
import { Button, useDoneFlash } from "./ui/Button";
import {
  BODIES,
  BOTTOMS,
  EXTRAS,
  FACES,
  HEADS,
  ITEMS,
  LASHES,
  PALETTES,
  POSES,
  TAILS,
  TOPS,
  randomFigure,
  switchBody,
  type FigureStyle,
} from "@/lib/figure";

function Choice<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<K, string>;
  value: K;
  onChange: (k: K) => void;
}) {
  return (
    <div>
      <span className="field-label">{label}</span>
      <div className="chips">
        {(Object.keys(options) as K[]).map((k) => (
          <button key={k} type="button" className={`chip ${k === value ? "on" : ""}`} onClick={() => onChange(k)}>
            {options[k]}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function FigureCustomizer({
  initial,
  weightKg,
  heightCm,
  goal,
}: {
  initial: FigureStyle;
  weightKg: number | null;
  heightCm: number | null;
  goal: number | null;
}) {
  const [fig, setFig] = useState(initial);
  const [state, action, pending] = useActionState(updateFigure, undefined);
  const done = useDoneFlash(state?.ok ? state : null);
  const base = weightKg ?? 70;
  const [previewW, setPreviewW] = useState(base);
  const set = <K extends keyof FigureStyle>(k: K, v: FigureStyle[K]) => setFig((f) => ({ ...f, [k]: v }));

  const min = Math.max(35, Math.floor(base - 15));
  const max = Math.min(200, Math.ceil(Math.max(base + 25, (goal ?? 0) + 5)));

  return (
    <form action={action} className="customizer">
      <div className="stage big">
        <BulkFigure style={fig} weightKg={previewW} heightCm={heightCm} size={260} />
        <label className="preview-slider">
          <span>
            Preview at <strong>{previewW.toFixed(1)} kg</strong>
            {previewW === base && weightKg != null && " (you now)"}
            {goal != null && Math.abs(previewW - goal) < 0.05 && " (your goal)"}
          </span>
          <input
            type="range"
            min={min}
            max={max}
            step={0.5}
            value={previewW}
            onChange={(e) => setPreviewW(Number(e.target.value))}
          />
        </label>
        <div className="row-btns">
          <button type="button" className="ghost small" onClick={() => setPreviewW(base)}>
            Now
          </button>
          {goal != null && (
            <button type="button" className="ghost small" onClick={() => setPreviewW(goal)}>
              Goal
            </button>
          )}
          <button type="button" className="ghost small" onClick={() => setFig(randomFigure(fig.body))}>
            🎲 Randomize
          </button>
        </div>
        {heightCm == null && <p className="hint">Add your height above so your figure is the right size.</p>}
      </div>

      <div className="stack">
        <div>
          <span className="field-label">Two-tone palette</span>
          <div className="palettes">
            {PALETTES.map(([a, b]) => (
              <button
                key={a + b}
                type="button"
                className={`palette ${fig.a === a && fig.b === b ? "on" : ""}`}
                onClick={() => setFig((f) => ({ ...f, a, b }))}
                aria-label={`Palette ${a} and ${b}`}
              >
                <span style={{ background: a }} />
                <span style={{ background: b }} />
              </button>
            ))}
          </div>
          <div className="tone-pickers">
            <label>
              Body
              <input type="color" value={fig.a} onChange={(e) => set("a", e.target.value)} />
            </label>
            <button type="button" className="ghost small" onClick={() => setFig((f) => ({ ...f, a: f.b, b: f.a }))}>
              ⇄ Swap
            </button>
            <label>
              Ink
              <input type="color" value={fig.b} onChange={(e) => set("b", e.target.value)} />
            </label>
          </div>
        </div>

        <Choice label="Character" options={BODIES} value={fig.body} onChange={(v) => setFig((f) => switchBody(f, v))} />
        <Choice label="Pose" options={POSES} value={fig.pose} onChange={(v) => set("pose", v)} />
        <Choice label="Hair / hat" options={HEADS} value={fig.head} onChange={(v) => set("head", v)} />
        <Choice label="Face" options={FACES} value={fig.face} onChange={(v) => set("face", v)} />
        <Choice label="Eyelashes" options={LASHES} value={fig.lashes} onChange={(v) => set("lashes", v)} />
        <Choice label="Top" options={TOPS} value={fig.top} onChange={(v) => set("top", v)} />
        <Choice label="Bottom" options={BOTTOMS} value={fig.bottom} onChange={(v) => set("bottom", v)} />
        <Choice label="On your head" options={EXTRAS} value={fig.extra} onChange={(v) => set("extra", v)} />
        <Choice label="Tail" options={TAILS} value={fig.tail} onChange={(v) => set("tail", v)} />
        <Choice label="Holding" options={ITEMS} value={fig.item} onChange={(v) => set("item", v)} />

        {(Object.keys(fig) as (keyof FigureStyle)[]).map((k) => (
          <input key={k} type="hidden" name={k} value={fig[k]} />
        ))}
        {state?.error && <p className="err">{state.error}</p>}
        <Button type="submit" busy={pending} done={done} busyLabel="Saving…" doneLabel="Saved">
          Save figure
        </Button>
      </div>
    </form>
  );
}
