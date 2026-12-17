/** Cartoon-figure customization. Shared by server and client (no server-only imports). */

export const POSES = { relaxed: "Chill", flex: "Double bicep", hips: "Hands on hips", wave: "Wave" } as const;
export const HEADS = {
  short: "Short hair",
  buzz: "Buzz cut",
  long: "Long hair",
  mohawk: "Mohawk",
  bald: "Bald",
  cap: "Cap",
  headband: "Headband",
  beanie: "Beanie",
} as const;
export const FACES = { smile: "Smile", grin: "Grin", focused: "Focused", shades: "Shades", roar: "Roar", derp: "Derp" } as const;
export const ITEMS = { none: "Nothing", dumbbell: "Dumbbell", shake: "Protein shake", drumstick: "Chicken leg", trophy: "Trophy" } as const;

export type Pose = keyof typeof POSES;
export type Head = keyof typeof HEADS;
export type Face = keyof typeof FACES;
export type Item = keyof typeof ITEMS;

export type FigureStyle = {
  a: string; // tone 1: body
  b: string; // tone 2: ink (outline, hair, shorts, details)
  pose: Pose;
  head: Head;
  face: Face;
  item: Item;
};

/** Ready-made two-tone palettes: [body, ink]. */
export const PALETTES: [string, string][] = [
  ["#ff6b2c", "#1b1410"],
  ["#ffd23f", "#2b1d00"],
  ["#f3e6d3", "#2a2420"],
  ["#3ddc84", "#0d2a1a"],
  ["#2ec4ff", "#081f33"],
  ["#c9b8ff", "#2a1659"],
  ["#ff4fa3", "#3a0d24"],
  ["#e8e8e8", "#151515"],
  ["#151515", "#ff6b2c"],
  ["#0d2a1a", "#3ddc84"],
];

const HEX = /^#[0-9a-fA-F]{6}$/;
const pick = <T extends string>(v: unknown, opts: Record<T, string>, d: T): T =>
  typeof v === "string" && v in opts ? (v as T) : d;

export function defaultFigure(color: string): FigureStyle {
  return { a: HEX.test(color) ? color : "#ff6b2c", b: "#16171c", pose: "relaxed", head: "short", face: "smile", item: "none" };
}

/** Accepts anything (DB JSON, form data) and returns a valid style. */
export function sanitizeFigure(raw: unknown, color: string): FigureStyle {
  const d = defaultFigure(color);
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Record<string, unknown>;
  return {
    a: typeof r.a === "string" && HEX.test(r.a) ? r.a.toLowerCase() : d.a,
    b: typeof r.b === "string" && HEX.test(r.b) ? r.b.toLowerCase() : d.b,
    pose: pick(r.pose, POSES, d.pose),
    head: pick(r.head, HEADS, d.head),
    face: pick(r.face, FACES, d.face),
    item: pick(r.item, ITEMS, d.item),
  };
}

export function randomFigure(): FigureStyle {
  const any = <T extends string>(o: Record<T, string>) => {
    const k = Object.keys(o) as T[];
    return k[Math.floor(Math.random() * k.length)];
  };
  const [a, b] = PALETTES[Math.floor(Math.random() * PALETTES.length)];
  return { a, b, pose: any(POSES), head: any(HEADS), face: any(FACES), item: any(ITEMS) };
}
