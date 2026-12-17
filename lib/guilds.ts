import { db, ensureSchema } from "./db";
import { flagDataUri, sanitizeFlag, type FlagStyle } from "./flag";
import { PODIUM_POINTS, type Board, type Lifter } from "./stats";

export type JoinMode = "open" | "request" | "invite";
export const JOIN_MODES: Record<JoinMode, { label: string; hint: string }> = {
  open: { label: "🔓 Open", hint: "Anyone can join instantly" },
  request: { label: "✋ Approval needed", hint: "The leader or officers accept new members" },
  invite: { label: "🔒 Invite only", hint: "Only invited people can join" },
};

export type GuildRow = {
  id: number;
  name: string;
  tag: string;
  motto: string | null;
  description: string | null;
  joinMode: JoinMode;
  flag: FlagStyle;
  flagUrl: string;
  hasUpload: boolean;
  color: string;
  createdAt: string;
};

export type Badge = { icon: string; label: string; hint: string };

export type GuildStat = GuildRow & {
  members: Lifter[];
  leader: Lifter | null;
  active: number; // members with 2+ weigh-ins
  totalGain: number; // kg, sum over members
  avgPct: number | null; // average all-time % gain of active members
  weekAvg: number | null; // average kg gained this week (members who logged)
  points: number;
  crowns: number;
  podiums: number;
  rank: number | null;
  badges: Badge[];
};

export type GuildWeek = { start: string; podium: { id: number; avg: number; points: number }[] };

const round = (n: number) => Math.round(n * 100) / 100;
const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

type Row = {
  id: number;
  name: string;
  tag: string;
  motto: string | null;
  description: string | null;
  join_mode: JoinMode;
  flag: unknown;
  flag_v: string | null;
  created_at: string;
};

export async function getGuildRows(): Promise<GuildRow[]> {
  await ensureSchema();
  const rows = await db()<Row[]>`
    SELECT id, name, tag, motto, description, join_mode, flag, created_at::date::text AS created_at,
           CASE WHEN flag_img IS NULL THEN NULL ELSE floor(extract(epoch FROM flag_updated_at))::text END AS flag_v
    FROM guilds ORDER BY id`;
  return rows.map((r) => {
    const flag = sanitizeFlag(r.flag);
    return {
      id: r.id,
      name: r.name,
      tag: r.tag,
      motto: r.motto,
      description: r.description,
      joinMode: r.join_mode,
      flag,
      flagUrl: r.flag_v ? `/guild-flag/${r.id}?v=${r.flag_v}` : flagDataUri(flag),
      hasUpload: r.flag_v != null,
      color: flag.a,
      createdAt: r.created_at,
    };
  });
}

/**
 * Guild competition, computed from members' weigh-ins:
 * - leaderboard: average all-time % gain of active members (fair for any guild size)
 * - weekly race: average kg gained per member that week; top 3 get 3/2/1 guild points
 * Uses current membership, so a new member brings their history with them.
 */
export function computeGuilds(rows: GuildRow[], board: Board) {
  const byGuild = new Map<number, Lifter[]>();
  for (const l of board.lifters) {
    if (!l.guild) continue;
    const list = byGuild.get(l.guild.id) ?? [];
    list.push(l);
    byGuild.set(l.guild.id, list);
  }

  const guilds: GuildStat[] = rows.map((g) => {
    const members = (byGuild.get(g.id) ?? []).sort((a, b) => roleOrder(a) - roleOrder(b));
    const active = members.filter((m) => m.points.length > 1);
    const pct = active.map((m) => m.totalGainPct!).filter((x) => x != null);
    const week = members.map((m) => m.weekGain).filter((x): x is number => x != null);
    return {
      ...g,
      members,
      leader: members.find((m) => m.guild?.role === "leader") ?? members[0] ?? null,
      active: active.length,
      totalGain: round(members.reduce((s, m) => s + (m.totalGain ?? 0), 0)),
      avgPct: pct.length ? round(avg(pct)!) : null,
      weekAvg: week.length ? round(avg(week)!) : null,
      points: 0,
      crowns: 0,
      podiums: 0,
      rank: null,
      badges: [],
    };
  });

  // weekly guild race over every finished week
  const history: GuildWeek[] = [];
  for (const ws of board.weeks) {
    const scored = guilds
      .map((g) => {
        const gains = g.members.map((m) => m.weekly[ws]).filter((x): x is number => x != null);
        return { g, avg: gains.length ? avg(gains)! : null };
      })
      .filter((x): x is { g: GuildStat; avg: number } => x.avg != null && x.avg > 0)
      .sort((a, b) => b.avg - a.avg)
      .slice(0, PODIUM_POINTS.length);
    if (scored.length === 0) continue;
    history.push({
      start: ws,
      podium: scored.map(({ g, avg: v }, i) => {
        g.points += PODIUM_POINTS[i];
        g.podiums += 1;
        if (i === 0) g.crowns += 1;
        return { id: g.id, avg: round(v), points: PODIUM_POINTS[i] };
      }),
    });
  }
  history.reverse();

  [...guilds]
    .filter((g) => g.avgPct != null)
    .sort((a, b) => b.avgPct! - a.avgPct! || b.totalGain - a.totalGain)
    .forEach((g, i) => (g.rank = i + 1));

  // badges
  const lastWinner = history[0]?.podium[0]?.id;
  const heaviest = Math.max(0, ...guilds.map((g) => g.totalGain));
  const now = Date.now();
  for (const g of guilds) {
    if (g.id === lastWinner) g.badges.push({ icon: "👑", label: "Champions", hint: "Won last week's guild race" });
    if (g.crowns > 0) g.badges.push({ icon: "🏆", label: `${g.crowns}× weekly winner`, hint: "Weeks finished in 1st place" });
    if (heaviest > 0 && g.totalGain === heaviest) g.badges.push({ icon: "🐘", label: "Heavyweights", hint: "Most total kg gained of any guild" });
    const loggedThisWeek = g.members.filter((m) => m.weekGain != null);
    if (g.members.length >= 2 && loggedThisWeek.length === g.members.length && loggedThisWeek.every((m) => m.weekGain! > 0))
      g.badges.push({ icon: "🔥", label: "All in", hint: "Every member gained this week" });
    if (g.members.some((m) => m.goalPct === 100)) g.badges.push({ icon: "🎯", label: "Goal getters", hint: "A member reached their goal weight" });
    if (g.members.length >= 5) g.badges.push({ icon: "👥", label: "Big crew", hint: "5 or more members" });
    if (now - Date.parse(g.createdAt) < 7 * 86_400_000) g.badges.push({ icon: "🌱", label: "Fresh", hint: "Founded this week" });
  }

  const weekLeader = [...guilds].filter((g) => (g.weekAvg ?? 0) > 0).sort((a, b) => b.weekAvg! - a.weekAvg!)[0] ?? null;
  return { guilds, history, weekLeader };
}

const roleOrder = (l: Lifter) => ({ leader: 0, officer: 1, member: 2 })[l.guild?.role ?? "member"];

/** Average % gain over time per guild, for the guild race chart. */
export function guildSeries(g: GuildStat): { date: string; weight: number }[] {
  const ms = g.members.filter((m) => m.points.length > 0);
  if (ms.length === 0) return [];
  const dates = [...new Set(ms.flatMap((m) => m.points.map((p) => p.date)))].sort();
  const idx = new Map(ms.map((m) => [m.id, -1]));
  const out: { date: string; weight: number }[] = [];
  for (const d of dates) {
    const vals: number[] = [];
    for (const m of ms) {
      let i = idx.get(m.id)!;
      while (i + 1 < m.points.length && m.points[i + 1].date <= d) i++;
      idx.set(m.id, i);
      if (i >= 0) vals.push(((m.points[i].weight - m.points[0].weight) / m.points[0].weight) * 100);
    }
    if (vals.length) out.push({ date: d, weight: round(avg(vals)!) });
  }
  return out;
}

/** Pending requests (to a guild) and invites (to a user). */
export async function getRequests(guildId: number) {
  return db()<{ user_id: number; created_at: string }[]>`
    SELECT user_id, created_at::text FROM guild_requests WHERE guild_id = ${guildId} ORDER BY created_at`;
}
export async function getInvitesFor(userId: number) {
  return db()<{ guild_id: number; invited_by: number | null }[]>`
    SELECT guild_id, invited_by FROM guild_invites WHERE user_id = ${userId} ORDER BY created_at DESC`;
}
export async function getInvitesFrom(guildId: number) {
  return db()<{ user_id: number }[]>`SELECT user_id FROM guild_invites WHERE guild_id = ${guildId}`;
}
export async function getMyRequests(userId: number) {
  const rows = await db()<{ guild_id: number }[]>`SELECT guild_id FROM guild_requests WHERE user_id = ${userId}`;
  return new Set(rows.map((r) => r.guild_id));
}
