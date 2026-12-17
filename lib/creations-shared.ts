/** User creations: drawn items, poses and animations. Shared by server and client. */
import { sanitizePose, type Pose } from "./rig";

export const DRAW_KINDS = {
  head: "Hair / hat",
  extra: "On your head",
  face: "Face",
  item: "Holding",
  tail: "Tail",
  top: "Top",
  bottom: "Bottom",
  sticker: "Sticker",
} as const;
export type DrawKind = keyof typeof DRAW_KINDS;
export type Kind = DrawKind | "pose" | "anim";
export const KIND_LABEL: Record<Kind, string> = { ...DRAW_KINDS, pose: "Pose", anim: "Animation" };
export const ALL_KINDS = Object.keys(KIND_LABEL) as Kind[];
export const isDrawKind = (k: string): k is DrawKind => k in DRAW_KINDS;

/** Which FigureStyle field a creation of this kind fills. Poses and animations both go in "pose". */
export const SLOT_FOR_KIND: Record<Kind, "head" | "extra" | "face" | "item" | "tail" | "top" | "bottom" | "sticker" | "pose"> = {
  head: "head",
  extra: "extra",
  face: "face",
  item: "item",
  tail: "tail",
  top: "top",
  bottom: "bottom",
  sticker: "sticker",
  pose: "pose",
  anim: "pose",
};

/** Where a sticker is attached. */
export const STICKER_ANCHORS = {
  head: "Head",
  chest: "Chest",
  back: "Back (behind)",
  hips: "Hips",
  lhand: "Left hand",
  rhand: "Right hand",
  lfoot: "Left foot",
  rfoot: "Right foot",
} as const;
export type Anchor = keyof typeof STICKER_ANCHORS;

/** The anchor each drawn kind is attached to. */
export const ANCHOR_FOR_KIND: Record<Exclude<DrawKind, "sticker">, Anchor> = {
  head: "head",
  extra: "head",
  face: "head",
  item: "rhand",
  tail: "hips",
  top: "chest",
  bottom: "hips",
};

/**
 * A drawing: strokes and bubbles in the anchor's local space.
 * c = tone: "a" (body colour) or "b" (ink), so it recolours for whoever wears it.
 */
export type Stroke = { t: "s"; c: "a" | "b"; w: number; p: number[] };
export type Blob = { t: "o"; c: "a" | "b"; x: number; y: number; r: number };
export type Drawing = { items: (Stroke | Blob)[]; anchor?: Anchor; behind?: boolean };

export const SPEEDS = { slow: 900, normal: 600, fast: 350 } as const;
export type Speed = keyof typeof SPEEDS;
export type Anim = { frames: Pose[]; speed: Speed };

export type Creation =
  | { id: number; kind: DrawKind; name: string; ownerId: number | null; data: Drawing }
  | { id: number; kind: "pose"; name: string; ownerId: number | null; data: Pose }
  | { id: number; kind: "anim"; name: string; ownerId: number | null; data: Anim };

/** Creations a figure is wearing, by slot. */
export type Parts = Partial<Record<"head" | "extra" | "face" | "item" | "tail" | "top" | "bottom" | "sticker" | "pose", Creation>>;

const LIMIT_ITEMS = 160;
const LIMIT_POINTS = 5000;
const r1 = (n: number) => Math.round(n * 10) / 10;

export function sanitizeDrawing(raw: unknown, kind: DrawKind): Drawing | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.items)) return null;
  const items: Drawing["items"] = [];
  let points = 0;
  for (const it of r.items.slice(0, LIMIT_ITEMS)) {
    if (!it || typeof it !== "object") continue;
    const o = it as Record<string, unknown>;
    const c = o.c === "a" ? "a" : "b";
    if (o.t === "s" && Array.isArray(o.p)) {
      const p = o.p
        .slice(0, 800)
        .map(Number)
        .filter(Number.isFinite)
        .map((v) => r1(Math.max(-220, Math.min(220, v))));
      if (p.length < 2 || p.length % 2) continue;
      points += p.length / 2;
      if (points > LIMIT_POINTS) break;
      items.push({ t: "s", c, w: r1(Math.max(1, Math.min(30, Number(o.w) || 4))), p });
    } else if (o.t === "o") {
      const x = Number(o.x);
      const y = Number(o.y);
      const rr = Number(o.r);
      if (![x, y, rr].every(Number.isFinite)) continue;
      items.push({ t: "o", c, x: r1(Math.max(-220, Math.min(220, x))), y: r1(Math.max(-220, Math.min(220, y))), r: r1(Math.max(1, Math.min(60, rr))) });
    }
  }
  if (items.length === 0) return null;
  const out: Drawing = { items };
  if (kind === "sticker") {
    out.anchor = typeof r.anchor === "string" && r.anchor in STICKER_ANCHORS ? (r.anchor as Anchor) : "chest";
    out.behind = r.behind === true;
  }
  return out;
}

export function sanitizeAnim(raw: unknown): Anim | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.frames)) return null;
  const frames = r.frames.slice(0, 5).map(sanitizePose).filter((p): p is Pose => p != null);
  if (frames.length < 2) return null;
  const speed = typeof r.speed === "string" && r.speed in SPEEDS ? (r.speed as Speed) : "normal";
  return { frames, speed };
}

export function sanitizeCreationData(kind: Kind, raw: unknown) {
  if (kind === "pose") return sanitizePose(raw);
  if (kind === "anim") return sanitizeAnim(raw);
  return sanitizeDrawing(raw, kind);
}

export const isCustom = (v: string | undefined | null): v is `c:${number}` => !!v && /^c:\d+$/.test(v);
export const customId = (v: string) => Number(v.slice(2));
