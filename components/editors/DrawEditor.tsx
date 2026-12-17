"use client";

import { useMemo, useRef, useState } from "react";
import BulkFigure, { DrawingG, FigureDefs } from "../BulkFigure";
import type { FigureStyle } from "@/lib/figure";
import { anchorTransform, bodyFor, POSE_PRESETS, rigFor, rootTransform } from "@/lib/rig";
import {
  ANCHOR_FOR_KIND,
  STICKER_ANCHORS,
  type Anchor,
  type DrawKind,
  type Drawing,
  type Parts,
  type Stroke,
  type Blob,
} from "@/lib/creations-shared";

type Item = Stroke | Blob;
type Tool = "pen" | "bubble" | "eraser";
const SIZES = { S: 3, M: 7, L: 14 } as const;
const BUBBLE_R = { S: 6, M: 11, L: 18 } as const;

/**
 * Draw directly on your figure. Strokes are stored relative to the anchor
 * (head, hand, hips…), so the drawing follows the figure in any pose and fits any body.
 */
export default function DrawEditor({
  kind,
  value,
  onChange,
  style,
  parts,
  weightKg,
  heightCm,
}: {
  kind: DrawKind;
  value: Drawing;
  onChange: (d: Drawing) => void;
  style: FigureStyle;
  parts: Parts;
  weightKg: number | null;
  heightCm: number | null;
}) {
  const [tone, setTone] = useState<"a" | "b">("b");
  const [size, setSize] = useState<keyof typeof SIZES>("M");
  const [tool, setTool] = useState<Tool>("pen");
  const [mirror, setMirror] = useState(kind === "head" || kind === "extra" || kind === "face" || kind === "top" || kind === "bottom");
  const [redo, setRedo] = useState<Item[][]>([]);
  const [undo, setUndo] = useState<Item[][]>([]);
  const [live, setLive] = useState<number[] | null>(null);
  const anchorRef = useRef<SVGGElement>(null);
  const drawing = useRef(false);

  const anchor: Anchor = kind === "sticker" ? (value.anchor ?? "chest") : ANCHOR_FOR_KIND[kind];
  const pose = POSE_PRESETS.relaxed;
  const body = useMemo(() => bodyFor(style.body, weightKg, heightCm), [style.body, weightKg, heightCm]);
  const rig = rigFor(body, pose);
  const items = value.items;

  function commit(next: Item[]) {
    setUndo((u) => [...u.slice(-60), items]);
    setRedo([]);
    onChange({ ...value, items: next });
  }

  function local(e: React.PointerEvent) {
    const g = anchorRef.current;
    const ctm = g?.getScreenCTM();
    if (!g || !ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
  }

  function eraseAt(x: number, y: number) {
    const hit = (it: Item) => {
      if (it.t === "o") return Math.hypot(it.x - x, it.y - y) <= it.r + 4;
      for (let i = 0; i < it.p.length; i += 2) if (Math.hypot(it.p[i] - x, it.p[i + 1] - y) <= it.w / 2 + 5) return true;
      return false;
    };
    const keep = items.filter((it) => !hit(it));
    if (keep.length !== items.length) commit(keep);
  }

  const mirrored = (it: Item): Item =>
    it.t === "o" ? { ...it, x: -it.x } : { ...it, p: it.p.map((v, i) => (i % 2 === 0 ? -v : v)) };

  function down(e: React.PointerEvent<SVGSVGElement>) {
    const p = local(e);
    if (!p) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === "eraser") {
      drawing.current = true;
      eraseAt(p.x, p.y);
    } else if (tool === "bubble") {
      const b: Blob = { t: "o", c: tone, x: p.x, y: p.y, r: BUBBLE_R[size] };
      commit(mirror && Math.abs(p.x) > 2 ? [...items, b, mirrored(b)] : [...items, b]);
    } else {
      drawing.current = true;
      setLive([p.x, p.y]);
    }
  }

  function move(e: React.PointerEvent<SVGSVGElement>) {
    if (!drawing.current) return;
    const p = local(e);
    if (!p) return;
    if (tool === "eraser") return eraseAt(p.x, p.y);
    setLive((l) => {
      if (!l) return l;
      const lx = l[l.length - 2];
      const ly = l[l.length - 1];
      if (Math.hypot(p.x - lx, p.y - ly) < 1.6 || l.length >= 800) return l;
      return [...l, p.x, p.y];
    });
  }

  function up() {
    if (!drawing.current) return;
    drawing.current = false;
    if (tool === "pen" && live) {
      const s: Stroke = { t: "s", c: tone, w: SIZES[size], p: live };
      commit(mirror ? [...items, s, mirrored(s)] : [...items, s]);
    }
    setLive(null);
  }

  const shown: Drawing = {
    ...value,
    items: live ? [...items, { t: "s", c: tone, w: SIZES[size], p: live }] : items,
  };
  const guideStyle = { ...style };

  return (
    <div className="editor">
      <div className="draw-stage">
        <div className="draw-guide" aria-hidden>
          <BulkFigure style={guideStyle} parts={parts} weightKg={weightKg} heightCm={heightCm} size={440} animate={false} pose={pose} omit={kind} />
        </div>
        <svg
          viewBox="-130 -75 260 380"
          className={`draw-svg tool-${tool}`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          role="img"
          aria-label="Drawing area"
        >
          <FigureDefs />
          <g transform={rootTransform(body, rig)}>
            <g ref={anchorRef} transform={anchorTransform(anchor, body, rig, pose)}>
              {mirror && <line x1={0} y1={-140} x2={0} y2={140} className="mirror-line" />}
              <DrawingG d={shown} a={style.a} b={style.b} />
              <circle r={2.5} className="anchor-dot" />
            </g>
          </g>
        </svg>
      </div>

      <div className="tools">
        <div className="tool-row">
          <span className="field-label">Color</span>
          <div className="seg">
            <button type="button" className={tone === "a" ? "on" : ""} onClick={() => setTone("a")}>
              <span className="tone-dot" style={{ background: style.a }} /> Body
            </button>
            <button type="button" className={tone === "b" ? "on" : ""} onClick={() => setTone("b")}>
              <span className="tone-dot" style={{ background: style.b }} /> Ink
            </button>
          </div>
        </div>
        <div className="tool-row">
          <span className="field-label">Tool</span>
          <div className="seg">
            {(["pen", "bubble", "eraser"] as Tool[]).map((t) => (
              <button key={t} type="button" className={tool === t ? "on" : ""} onClick={() => setTool(t)}>
                {t === "pen" ? "✏️ Pen" : t === "bubble" ? "🫧 Bubble" : "🧽 Eraser"}
              </button>
            ))}
          </div>
        </div>
        <div className="tool-row">
          <span className="field-label">Size</span>
          <div className="seg">
            {(Object.keys(SIZES) as (keyof typeof SIZES)[]).map((s) => (
              <button key={s} type="button" className={size === s ? "on" : ""} onClick={() => setSize(s)}>
                {s}
              </button>
            ))}
          </div>
          <button type="button" className={`chip ${mirror ? "on" : ""}`} onClick={() => setMirror((m) => !m)}>
            🪞 Mirror {mirror ? "on" : "off"}
          </button>
        </div>
        <div className="tool-row">
          <button type="button" className="ghost small" disabled={undo.length === 0} onClick={() => {
            const prev = undo[undo.length - 1];
            setUndo((u) => u.slice(0, -1));
            setRedo((r) => [...r, items]);
            onChange({ ...value, items: prev });
          }}>
            ↶ Undo
          </button>
          <button type="button" className="ghost small" disabled={redo.length === 0} onClick={() => {
            const next = redo[redo.length - 1];
            setRedo((r) => r.slice(0, -1));
            setUndo((u) => [...u, items]);
            onChange({ ...value, items: next });
          }}>
            ↷ Redo
          </button>
          <button type="button" className="ghost small" disabled={items.length === 0} onClick={() => commit([])}>
            🗑 Clear
          </button>
        </div>
        {kind === "sticker" && (
          <div className="tool-row wrap">
            <span className="field-label">Stick it on</span>
            <div className="chips">
              {(Object.keys(STICKER_ANCHORS) as Anchor[]).map((k) => (
                <button key={k} type="button" className={`chip ${anchor === k ? "on" : ""}`} onClick={() => onChange({ ...value, anchor: k })}>
                  {STICKER_ANCHORS[k]}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`chip ${value.behind ? "on" : ""}`}
              onClick={() => onChange({ ...value, behind: !value.behind })}
            >
              {value.behind ? "Behind the body" : "In front of the body"}
            </button>
          </div>
        )}
        <p className="hint">
          It&apos;s drawn in your colors here. On anyone else it uses their colors: “Body” becomes their body color and “Ink” their ink.
        </p>
      </div>
    </div>
  );
}
