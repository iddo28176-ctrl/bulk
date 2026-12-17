"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { updateFigure } from "@/app/actions";
import Figure from "./Figure";
import CreationThumb from "./CreationThumb";
import { customId, isCustom, SLOT_FOR_KIND, type Creation, type Kind, type Parts } from "@/lib/creations-shared";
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

export type OwnedCreation = Creation & { mine: boolean };

function Choice<K extends string>({
  label,
  options,
  value,
  onChange,
  custom,
  makeKinds,
  style,
}: {
  label: string;
  options: Record<K, string>;
  value: string;
  onChange: (k: K) => void;
  custom?: OwnedCreation[];
  makeKinds?: Kind[];
  style?: FigureStyle;
}) {
  const mine = custom?.filter((c) => c.mine) ?? [];
  const friends = custom?.filter((c) => !c.mine) ?? [];
  const chip = (c: OwnedCreation) => (
    <button
      key={c.id}
      type="button"
      className={`chip custom-chip ${value === `c:${c.id}` ? "on" : ""}`}
      onClick={() => onChange(`c:${c.id}` as K)}
      title={c.name}
    >
      {style && <CreationThumb c={c} style={style} size={26} />}
      <span className="ellipsis">{c.name}</span>
    </button>
  );
  return (
    <div className="choice">
      <span className="field-label">{label}</span>
      <div className="chips">
        {(Object.keys(options) as K[]).map((k) => (
          <button key={k} type="button" className={`chip ${k === value ? "on" : ""}`} onClick={() => onChange(k)}>
            {options[k]}
          </button>
        ))}
      </div>
      {makeKinds && (
        <>
          {mine.length > 0 && <span className="sub-label">Mine</span>}
          <div className="chips">
            {mine.map(chip)}
            {makeKinds.map((k) => (
              <Link key={k} href={`/create/${k}`} className="chip make-chip">
                ＋ {k === "anim" ? "Make an animation" : k === "pose" ? "Make a pose" : "Make your own"}
              </Link>
            ))}
          </div>
          {friends.length > 0 && (
            <>
              <span className="sub-label">From friends</span>
              <div className="chips">{friends.map(chip)}</div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function FigureCustomizer({
  initial,
  creations = [],
  weightKg,
  heightCm,
  goal,
}: {
  initial: FigureStyle;
  weightKg: number | null;
  heightCm: number | null;
  goal: number | null;
  creations?: OwnedCreation[];
}) {
  const [fig, setFig] = useState(initial);
  const [state, action, pending] = useActionState(updateFigure, undefined);
  const done = useDoneFlash(state?.ok ? state : null);
  const base = weightKg ?? 70;
  const [previewW, setPreviewW] = useState(base);
  const set = <K extends keyof FigureStyle>(k: K, v: FigureStyle[K]) => setFig((f) => ({ ...f, [k]: v }));
  const byId = useMemo(() => new Map(creations.map((c) => [c.id, c])), [creations]);
  /** creations of these kinds, for a category's Mine / From friends chips */
  const of = (...kinds: Kind[]) => creations.filter((c) => kinds.includes(c.kind));
  // resolve whatever custom creations are selected, for the live preview
  const parts: Parts = {};
  for (const [slot, v] of Object.entries(fig)) {
    if (typeof v === "string" && isCustom(v)) {
      const c = byId.get(customId(v));
      if (c && SLOT_FOR_KIND[c.kind] === slot) (parts as Record<string, Creation>)[slot] = c;
    }
  }
  const editable = Object.values(fig)
    .filter((v): v is `c:${number}` => typeof v === "string" && isCustom(v))
    .map((v) => byId.get(customId(v)))
    .filter((c): c is OwnedCreation => !!c && c.mine);

  const min = Math.max(35, Math.floor(base - 15));
  const max = Math.min(200, Math.ceil(Math.max(base + 25, (goal ?? 0) + 5)));

  return (
    <form action={action} className="customizer">
      <div className="stage big">
        <Figure style={fig} parts={parts} weightKg={previewW} heightCm={heightCm} size={260} />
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
        <Choice label="Pose" options={POSES} value={fig.pose} onChange={(v) => set("pose", v)} custom={of("pose", "anim")} makeKinds={["pose", "anim"]} style={fig} />
        <Choice label="Hair / hat" options={HEADS} value={fig.head} onChange={(v) => set("head", v)} custom={of("head")} makeKinds={["head"]} style={fig} />
        <Choice label="Face" options={FACES} value={fig.face} onChange={(v) => set("face", v)} custom={of("face")} makeKinds={["face"]} style={fig} />
        <Choice label="Eyelashes" options={LASHES} value={fig.lashes} onChange={(v) => set("lashes", v)} />
        <Choice label="Top" options={TOPS} value={fig.top} onChange={(v) => set("top", v)} custom={of("top")} makeKinds={["top"]} style={fig} />
        <Choice label="Bottom" options={BOTTOMS} value={fig.bottom} onChange={(v) => set("bottom", v)} custom={of("bottom")} makeKinds={["bottom"]} style={fig} />
        <Choice label="On your head" options={EXTRAS} value={fig.extra} onChange={(v) => set("extra", v)} custom={of("extra")} makeKinds={["extra"]} style={fig} />
        <Choice label="Tail" options={TAILS} value={fig.tail} onChange={(v) => set("tail", v)} custom={of("tail")} makeKinds={["tail"]} style={fig} />
        <Choice label="Holding" options={ITEMS} value={fig.item} onChange={(v) => set("item", v)} custom={of("item")} makeKinds={["item"]} style={fig} />
        <Choice
          label="Sticker"
          options={{ none: "No sticker" }}
          value={fig.sticker}
          onChange={(v) => set("sticker", v)}
          custom={of("sticker")}
          makeKinds={["sticker"]}
          style={fig}
        />
        {editable.length > 0 && (
          <div className="edit-links">
            {editable.map((c) => (
              <Link key={c.id} href={`/create/${c.kind}?id=${c.id}`} className="ghost small">
                ✎ Edit “{c.name}”
              </Link>
            ))}
          </div>
        )}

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
