import "server-only";
import { db } from "./db";

export type Role = "leader" | "officer" | "member";
type Sql = ReturnType<typeof db>;

export async function membership(sql: Sql, userId: number) {
  const [m] = await sql<{ guild_id: number; role: Role }[]>`
    SELECT guild_id, role FROM guild_members WHERE user_id = ${userId}`;
  return m ?? null;
}

/** Joining a guild clears every other pending request and invite for that person. */
export async function addMember(sql: Sql, guildId: number, userId: number, role: Role = "member") {
  await sql`INSERT INTO guild_members (guild_id, user_id, role) VALUES (${guildId}, ${userId}, ${role})`;
  await sql`DELETE FROM guild_requests WHERE user_id = ${userId}`;
  await sql`DELETE FROM guild_invites WHERE user_id = ${userId}`;
}

/** If the leader leaves, the longest-serving officer (or member) takes over; an empty guild is disbanded. */
export async function removeMember(sql: Sql, guildId: number, userId: number) {
  const [gone] = await sql<{ role: Role }[]>`
    DELETE FROM guild_members WHERE guild_id = ${guildId} AND user_id = ${userId} RETURNING role`;
  if (!gone) return;
  const left = await sql<{ user_id: number; role: Role }[]>`
    SELECT user_id, role FROM guild_members WHERE guild_id = ${guildId}
    ORDER BY CASE role WHEN 'officer' THEN 0 ELSE 1 END, joined_at`;
  if (left.length === 0) {
    await sql`DELETE FROM guilds WHERE id = ${guildId}`;
  } else if (gone.role === "leader") {
    await sql`UPDATE guild_members SET role = 'leader' WHERE guild_id = ${guildId} AND user_id = ${left[0].user_id}`;
  }
}

/** Used when someone deletes their account. Server-only: never exported from a "use server" file. */
export async function leaveAnyGuild(userId: number) {
  const sql = db();
  const m = await membership(sql, userId);
  if (m) await removeMember(sql, m.guild_id, userId);
}

