import { db, ensureSchema } from "./db";
import { sanitizeFigure, type FigureStyle } from "./figure";
import { flagDataUri, sanitizeFlag } from "./flag";
import { creationsById, partsFor, referencedIds } from "./creations";
import type { Parts } from "./creations-shared";

/** The guild a person belongs to, as shown next to their name. */
export type GuildRef = { id: number; name: string; tag: string; flagUrl: string; color: string; role: "leader" | "officer" | "member" };

export type Point = { date: string; weight: number };

export type Lifter = {
  id: number;
  username: string;
  name: string; // nickname, falls back to username
  bio: string | null;
  color: string; // hex
  avatarUrl: string | null;
  goal: number | null;
  heightCm: number | null;
  figure: FigureStyle;
  parts: Parts; // custom creations this figure wears
  guild: GuildRef | null;
  weekly: Record<string, number>; // finished week start → kg gained that week
  joined: string;
  points: Point[]; // weigh-ins, sorted by date
  start: number | null;
  current: number | null;
  totalGain: number | null; // kg since first weigh-in
  totalGainPct: number | null;
  goalPct: number | null; // 0–100, progress from start to goal
  bmiStart: number | null;
  bmiNow: number | null;
  weekGain: number | null; // kg gained in the current (unfinished) week
  score: number; // points from finished weeks
  crowns: number; // weeks finished in 1st place
  podiums: number; // weeks finished top 3
  allTimeRank: number | null; // place on the all-time % board
  scoreRank: number | null;
};

export type WeekResult = {
  start: string; // Sunday, YYYY-MM-DD
  end: string; // Saturday
  podium: { id: number; gain: number; points: number }[];
};

export type Board = {
  lifters: Lifter[];
  weeks: string[]; // every finished week start, oldest first
  history: WeekResult[]; // finished weeks, newest first
  week: { start: string; end: string }; // the week in progress
};

/** Points for finishing a week 1st / 2nd / 3rd. */
export const PODIUM_POINTS = [3, 2, 1];

/** Weeks run Sunday → Saturday in this timezone. */
const TZ = process.env.BOARD_TIMEZONE || "Asia/Jerusalem";

const DAY = 86_400_000;
const round = (n: number) => Math.round(n * 100) / 100;
const dayNum = (date: string) => Math.floor(Date.parse(date) / DAY); // days since 1970-01-01
const dayStr = (d: number) => new Date(d * DAY).toISOString().slice(0, 10);
const sundayOf = (d: number) => d - ((d + 4) % 7); // 1970-01-01 was a Thursday
const todayNum = () => dayNum(new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date()));

/** Distinct default colors (golden-angle hue spacing), returned as hex. */
export function colorFor(i: number) {
  const h = (i * 137.508 + 20) % 360;
  const s = 0.8;
  const l = 0.6;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/**
 * Gain inside the week [ws, ws+6] (day numbers).
 * Baseline: last weigh-in in the 7 days before the week starts; if none, the
 * first weigh-in of the week. End: last weigh-in of the week. Null if no data.
 */
export function gainInWeek(points: Point[], ws: number): number | null {
  const we = ws + 6;
  let before: Point | undefined;
  let first: Point | undefined;
  let last: Point | undefined;
  for (const p of points) {
    const d = dayNum(p.date);
    if (d < ws && d >= ws - 7) before = p;
    if (d >= ws && d <= we) {
      first ??= p;
      last = p;
    }
  }
  if (!last) return null;
  const base = before ?? first!;
  if (base === last) return null;
  return round(last.weight - base.weight);
}

type UserRow = {
  id: number;
  username: string;
  display_name: string | null;
  bio: string | null;
  color: string | null;
  goal: string | null;
  height: string | null;
  figure: unknown;
  g_id: number | null;
  g_name: string | null;
  g_tag: string | null;
  g_role: GuildRef["role"] | null;
  g_flag: unknown;
  g_flag_v: string | null;
  avatar_v: string | null;
  joined: string;
};

const bmi = (kg: number | null, cm: number | null) =>
  kg != null && cm ? Math.round((kg / (cm / 100) ** 2) * 10) / 10 : null;

function guildRef(u: UserRow): GuildRef {
  const flag = sanitizeFlag(u.g_flag);
  return {
    id: u.g_id!,
    name: u.g_name ?? "",
    tag: u.g_tag ?? "",
    role: u.g_role ?? "member",
    color: flag.a,
    flagUrl: u.g_flag_v ? `/guild-flag/${u.g_id}?v=${u.g_flag_v}` : flagDataUri(flag),
  };
}

export async function getBoard(): Promise<Board> {
  await ensureSchema();
  const sql = db();

  const users = await sql<UserRow[]>`
    SELECT u.id, u.username, u.display_name, u.bio, u.color,
           u.goal_kg::text AS goal, u.height_cm::text AS height, u.figure,
           CASE WHEN u.avatar IS NULL THEN NULL
                ELSE floor(extract(epoch FROM u.avatar_updated_at))::text END AS avatar_v,
           u.created_at::date::text AS joined,
           g.id AS g_id, g.name AS g_name, g.tag AS g_tag, gm.role AS g_role, g.flag AS g_flag,
           CASE WHEN g.flag_img IS NULL THEN NULL ELSE floor(extract(epoch FROM g.flag_updated_at))::text END AS g_flag_v
    FROM users u
    LEFT JOIN guild_members gm ON gm.user_id = u.id
    LEFT JOIN guilds g ON g.id = gm.guild_id
    ORDER BY u.id`;
  const rows = await sql<{ user_id: number; date: string; weight: string }[]>`
    SELECT user_id, logged_on::text AS date, weight_kg::text AS weight
    FROM weigh_ins ORDER BY logged_on`;

  const byUser = new Map<number, Point[]>();
  for (const r of rows) {
    const list = byUser.get(r.user_id) ?? [];
    list.push({ date: r.date, weight: Number(r.weight) });
    byUser.set(r.user_id, list);
  }

  const lifters: Lifter[] = users.map((u, i) => {
    const points = byUser.get(u.id) ?? [];
    const start = points[0]?.weight ?? null;
    const current = points.at(-1)?.weight ?? null;
    const totalGain = start != null && current != null ? round(current - start) : null;
    const goal = u.goal != null ? Number(u.goal) : null;
    const heightCm = u.height != null ? Number(u.height) : null;
    let goalPct: number | null = null;
    if (goal != null && start != null && current != null && goal !== start) {
      goalPct = Math.max(0, Math.min(100, Math.round(((current - start) / (goal - start)) * 100)));
    }
    const color = u.color || colorFor(i);
    return {
      id: u.id,
      username: u.username,
      name: u.display_name || u.username,
      bio: u.bio,
      color,
      figure: sanitizeFigure(u.figure, color),
      parts: {},
      guild: u.g_id ? guildRef(u) : null,
      weekly: {},
      avatarUrl: u.avatar_v ? `/avatar/${u.id}?v=${u.avatar_v}` : null,
      goal,
      heightCm,
      joined: u.joined,
      points,
      start,
      current,
      totalGain,
      totalGainPct: totalGain != null && start ? round((totalGain / start) * 100) : null,
      goalPct,
      bmiStart: bmi(start, heightCm),
      bmiNow: bmi(current, heightCm),
      weekGain: null,
      score: 0,
      crowns: 0,
      podiums: 0,
      allTimeRank: null,
      scoreRank: null,
    };
  });

  // ---- custom creations people are wearing ----
  const created = await creationsById(lifters.flatMap((l) => referencedIds(l.figure)));
  for (const l of lifters) l.parts = partsFor(l.figure, created);

  // ---- Weekly competition: score every finished week ----
  const thisWeek = sundayOf(todayNum());
  const history: WeekResult[] = [];
  if (rows.length > 0) {
    const firstWeek = sundayOf(dayNum(rows[0].date));
    for (let ws = firstWeek; ws < thisWeek; ws += 7) {
      const all = lifters.map((l) => ({ l, gain: gainInWeek(l.points, ws) }));
      for (const { l, gain } of all) if (gain != null) l.weekly[dayStr(ws)] = gain;
      const ranked = all
        .filter((x): x is { l: Lifter; gain: number } => x.gain != null && x.gain > 0)
        .sort((a, b) => b.gain - a.gain)
        .slice(0, PODIUM_POINTS.length);
      if (ranked.length === 0) continue;
      const podium = ranked.map(({ l, gain }, place) => {
        const pts = PODIUM_POINTS[place];
        l.score += pts;
        l.podiums += 1;
        if (place === 0) l.crowns += 1;
        return { id: l.id, gain, points: pts };
      });
      history.push({ start: dayStr(ws), end: dayStr(ws + 6), podium });
    }
  }
  const weeks: string[] = [];
  if (rows.length > 0) for (let ws = sundayOf(dayNum(rows[0].date)); ws < thisWeek; ws += 7) weeks.push(dayStr(ws));
  history.reverse();
  for (const l of lifters) l.weekGain = gainInWeek(l.points, thisWeek);

  // ---- Ranks ----
  [...lifters]
    .filter((l) => l.totalGainPct != null && l.points.length > 1)
    .sort((a, b) => b.totalGainPct! - a.totalGainPct!)
    .forEach((l, i) => (l.allTimeRank = i + 1));
  [...lifters]
    .filter((l) => l.score > 0)
    .sort((a, b) => b.score - a.score || b.crowns - a.crowns)
    .forEach((l, i) => (l.scoreRank = i + 1));

  return {
    lifters,
    weeks,
    history,
    week: { start: dayStr(thisWeek), end: dayStr(thisWeek + 6) },
  };
}
