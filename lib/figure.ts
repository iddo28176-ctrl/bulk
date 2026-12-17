/** Cartoon-figure customization. Shared by server and client (no server-only imports). */

export const BODIES = { guy: "Guy", girl: "Girl" } as const;
export const POSES = { relaxed: "Chill", flex: "Double bicep", hips: "Hands on hips", wave: "Wave" } as const;
export const HEADS = {
  short: "Short hair",
  buzz: "Buzz cut",
  long: "Long hair",
  ponytail: "Ponytail",
  bun: "Bun",
  pigtails: "Pigtails",
  bob: "Bob",
  afro: "Afro",
  mohawk: "Mohawk",
  bald: "Bald",
  cap: "Cap",
  headband: "Headband",
  beanie: "Beanie",
} as const;
export const FACES = {
  smile: "Smile",
  grin: "Grin",
  wink: "Wink",
  kiss: "Kiss",
  happy: "Happy ^^",
  cat: "Cat :3",
  starstruck: "Star eyes",
  tongue: "Tongue out",
  sleepy: "Sleepy",
  focused: "Focused",
  shades: "Shades",
  roar: "Roar",
  derp: "Derp",
} as const;
export const LASHES = { no: "No lashes", yes: "Lashes" } as const;
export const TOPS = { none: "No top", sportsbra: "Sports bra", tank: "Tank top", tee: "T-shirt" } as const;
export const BOTTOMS = { shorts: "Shorts", leggings: "Leggings", skirt: "Tennis skirt" } as const;
export const EXTRAS = {
  none: "Nothing",
  catears: "Cat ears",
  bunnyears: "Bunny ears",
  bearears: "Bear ears",
  horns: "Horns",
  halo: "Halo",
  partyhat: "Party hat",
  bow: "Bow",
  flower: "Flower",
  sprout: "Sprout",
  antennae: "Antennae",
  glasses: "Glasses",
  earrings: "Earrings",
  headphones: "Headphones",
} as const;
export const TAILS = { none: "No tail", cat: "Cat tail", bunny: "Bunny tail", devil: "Devil tail" } as const;
export const ITEMS = {
  none: "Nothing",
  dumbbell: "Dumbbell",
  kettlebell: "Kettlebell",
  shake: "Protein shake",
  drumstick: "Chicken leg",
  banana: "Banana",
  burger: "Burger",
  trophy: "Trophy",
} as const;

export type Body = keyof typeof BODIES;
export type Pose = keyof typeof POSES;
export type Head = keyof typeof HEADS;
export type Face = keyof typeof FACES;
export type Lashes = keyof typeof LASHES;
export type Top = keyof typeof TOPS;
export type Bottom = keyof typeof BOTTOMS;
export type Extra = keyof typeof EXTRAS;
export type Tail = keyof typeof TAILS;
export type Item = keyof typeof ITEMS;

export type FigureStyle = {
  a: string; // tone 1: body
  b: string; // tone 2: ink (outline, hair, clothes, details)
  body: Body;
  pose: Pose;
  head: Head;
  face: Face;
  lashes: Lashes;
  top: Top;
  bottom: Bottom;
  extra: Extra;
  tail: Tail;
  item: Item;
  sticker: string; // "none" or a custom creation "c:<id>"
};

export const FIGURE_KEYS = ["a", "b", "body", "pose", "head", "face", "lashes", "top", "bottom", "extra", "tail", "item", "sticker"] as const;

/** Slots that can hold a user creation ("c:<id>") instead of a preset. */
export const CUSTOM_SLOTS = ["head", "extra", "face", "item", "tail", "top", "bottom", "sticker", "pose"] as const;

/** Ready-made two-tone palettes: [body, ink]. */
export const PALETTES: [string, string][] = [
  ["#ff6b2c", "#1b1410"],
  ["#ffd23f", "#2b1d00"],
  ["#f3e6d3", "#2a2420"],
  ["#3ddc84", "#0d2a1a"],
  ["#2ec4ff", "#081f33"],
  ["#c9b8ff", "#2a1659"],
  ["#ff4fa3", "#3a0d24"],
  ["#ffc2d9", "#5a1238"],
  ["#ffe6b3", "#6b2f1a"],
  ["#e8e8e8", "#151515"],
  ["#151515", "#ff6b2c"],
  ["#0d2a1a", "#3ddc84"],
];

const HEX = /^#[0-9a-fA-F]{6}$/;
const pick = <T extends string>(v: unknown, opts: Record<T, string>, d: T): T =>
  typeof v === "string" && v in opts ? (v as T) : d;
const CUSTOM = /^c:\d{1,9}$/;
/** Same as pick, but a creation reference "c:<id>" is also allowed. */
const pickC = <T extends string>(v: unknown, opts: Record<T, string>, d: T): T =>
  typeof v === "string" && CUSTOM.test(v) ? (v as T) : pick(v, opts, d);

export function defaultFigure(color: string): FigureStyle {
  return {
    a: HEX.test(color) ? color : "#ff6b2c",
    b: "#16171c",
    body: "guy",
    pose: "relaxed",
    head: "short",
    face: "smile",
    lashes: "no",
    top: "none",
    bottom: "shorts",
    extra: "none",
    tail: "none",
    item: "none",
    sticker: "none",
  };
}

/** Accepts anything (DB JSON, form data) and returns a valid style. Older saved figures get the defaults for new fields. */
export function sanitizeFigure(raw: unknown, color: string): FigureStyle {
  const d = defaultFigure(color);
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Record<string, unknown>;
  return {
    a: typeof r.a === "string" && HEX.test(r.a) ? r.a.toLowerCase() : d.a,
    b: typeof r.b === "string" && HEX.test(r.b) ? r.b.toLowerCase() : d.b,
    body: pick(r.body, BODIES, d.body),
    pose: pickC(r.pose, POSES, d.pose),
    head: pickC(r.head, HEADS, d.head),
    face: pickC(r.face, FACES, d.face),
    lashes: pick(r.lashes, LASHES, d.lashes),
    top: pickC(r.top, TOPS, d.top),
    bottom: pickC(r.bottom, BOTTOMS, d.bottom),
    extra: pickC(r.extra, EXTRAS, d.extra),
    tail: pickC(r.tail, TAILS, d.tail),
    item: pickC(r.item, ITEMS, d.item),
    sticker: typeof r.sticker === "string" && CUSTOM.test(r.sticker) ? r.sticker : "none",
  };
}

const anyOf = <T extends string>(o: Record<T, string>) => {
  const k = Object.keys(o) as T[];
  return k[Math.floor(Math.random() * k.length)];
};

/** Randomize the look, keeping the chosen body type. */
export function randomFigure(body: Body = "guy"): FigureStyle {
  const [a, b] = PALETTES[Math.floor(Math.random() * PALETTES.length)];
  return {
    a,
    b,
    body,
    pose: anyOf(POSES),
    head: anyOf(HEADS),
    face: anyOf(FACES),
    lashes: body === "girl" ? "yes" : anyOf(LASHES),
    top: body === "girl" ? (["sportsbra", "tank", "tee"] as const)[Math.floor(Math.random() * 3)] : anyOf(TOPS),
    bottom: anyOf(BOTTOMS),
    extra: anyOf(EXTRAS),
    tail: Math.random() < 0.4 ? anyOf(TAILS) : "none",
    item: anyOf(ITEMS),
    sticker: "none",
  };
}

/** Sensible starting look when someone switches body type. */
export function switchBody(f: FigureStyle, body: Body): FigureStyle {
  if (body === f.body) return f;
  if (body === "girl") {
    return {
      ...f,
      body,
      lashes: "yes",
      top: f.top === "none" ? "sportsbra" : f.top,
      head: f.head === "short" || f.head === "buzz" || f.head === "bald" ? "ponytail" : f.head,
    };
  }
  return { ...f, body, lashes: "no", top: f.top === "sportsbra" ? "none" : f.top };
}
