/** Guild flags: a generated two-tone flag (pattern + emblem), or an uploaded photo. Shared server/client. */

export const PATTERNS = {
  solid: "Solid",
  stripe: "Stripe",
  tricolor: "Tricolor",
  diagonal: "Diagonal",
  cross: "Cross",
  circle: "Circle",
  chevron: "Chevron",
  checker: "Checkers",
} as const;
export type Pattern = keyof typeof PATTERNS;

export const EMBLEMS = ["💪", "🔥", "🦍", "🐻", "🦁", "⚡", "🍗", "🏋️", "👑", "💀", "🥚", "🌯", "🐉", "⭐", "🫧", ""];

export const FLAG_PALETTES: [string, string][] = [
  ["#ffd84d", "#211c52"],
  ["#ff6f7d", "#ffffff"],
  ["#2fd39a", "#0d2a1a"],
  ["#2ec4ff", "#ffffff"],
  ["#7b61ff", "#ffd84d"],
  ["#ff6b2c", "#151515"],
  ["#ffffff", "#e0242f"],
  ["#151515", "#ffd84d"],
];

export type FlagStyle = { pattern: Pattern; a: string; b: string; emblem: string };

const HEX = /^#[0-9a-fA-F]{6}$/;

export function defaultFlag(): FlagStyle {
  return { pattern: "stripe", a: "#ffd84d", b: "#211c52", emblem: "💪" };
}

/** Emblem: at most 2 visible characters (one emoji, or two letters). */
export function cleanEmblem(v: unknown): string {
  const s = typeof v === "string" ? v.replace(/[<>&"'`]/g, "").trim() : "";
  const seg = typeof Intl !== "undefined" && "Segmenter" in Intl
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s), (x) => x.segment)
    : Array.from(s);
  return seg.slice(0, 2).join("");
}

export function sanitizeFlag(raw: unknown): FlagStyle {
  const d = defaultFlag();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Record<string, unknown>;
  return {
    pattern: typeof r.pattern === "string" && r.pattern in PATTERNS ? (r.pattern as Pattern) : d.pattern,
    a: typeof r.a === "string" && HEX.test(r.a) ? r.a.toLowerCase() : d.a,
    b: typeof r.b === "string" && HEX.test(r.b) ? r.b.toLowerCase() : d.b,
    emblem: r.emblem === undefined ? d.emblem : cleanEmblem(r.emblem),
  };
}

/** The generated flag as an SVG string (300×200). */
export function flagSvg(f: FlagStyle): string {
  const { a, b } = f;
  let shapes = "";
  let ex = 150;
  let ey = 100;
  switch (f.pattern) {
    case "stripe":
      shapes = `<rect width="300" height="200" fill="${a}"/><rect y="70" width="300" height="60" fill="${b}"/>`;
      break;
    case "tricolor":
      shapes = `<rect width="300" height="200" fill="${a}"/><rect x="100" width="100" height="200" fill="${b}"/>`;
      break;
    case "diagonal":
      shapes = `<rect width="300" height="200" fill="${a}"/><path d="M0 200 L300 0 L300 200 Z" fill="${b}"/>`;
      ex = 110;
      ey = 75;
      break;
    case "cross":
      shapes = `<rect width="300" height="200" fill="${a}"/><rect x="85" width="40" height="200" fill="${b}"/><rect y="80" width="300" height="40" fill="${b}"/>`;
      ex = 215;
      ey = 50;
      break;
    case "circle":
      shapes = `<rect width="300" height="200" fill="${a}"/><circle cx="150" cy="100" r="64" fill="${b}"/>`;
      break;
    case "chevron":
      shapes = `<rect width="300" height="200" fill="${a}"/><path d="M0 0 L130 100 L0 200 Z" fill="${b}"/>`;
      ex = 50;
      break;
    case "checker": {
      shapes = `<rect width="300" height="200" fill="${a}"/>`;
      for (let x = 0; x < 6; x++)
        for (let y = 0; y < 4; y++) if ((x + y) % 2) shapes += `<rect x="${x * 50}" y="${y * 50}" width="50" height="50" fill="${b}"/>`;
      break;
    }
    default:
      shapes = `<rect width="300" height="200" fill="${a}"/>`;
  }
  const emblem = f.emblem
    ? `<text x="${ex}" y="${ey}" font-size="84" text-anchor="middle" dominant-baseline="central" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif" font-weight="800" fill="${f.pattern === "circle" ? a : b}">${f.emblem}</text>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="300" height="200">${shapes}${emblem}</svg>`;
}

export const flagDataUri = (f: FlagStyle) => `data:image/svg+xml,${encodeURIComponent(flagSvg(f))}`;
