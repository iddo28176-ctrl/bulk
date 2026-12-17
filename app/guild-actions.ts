"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, ensureSchema } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { sanitizeFlag } from "@/lib/flag";
import type { FormState } from "./actions";
import { addMember, membership, removeMember, type Role } from "@/lib/guild-ops";


const clean = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max);

function readGuildForm(form: FormData) {
  const name = clean(form.get("name"), 24);
  const tag = clean(form.get("tag"), 5).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const motto = clean(form.get("motto"), 80);
  const description = String(form.get("description") ?? "")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 500);
  const mode = String(form.get("join_mode") ?? "request");
  const joinMode = mode === "open" || mode === "invite" ? mode : "request";
  const flag = sanitizeFlag({
    pattern: form.get("pattern"),
    a: form.get("flag_a"),
    b: form.get("flag_b"),
    emblem: form.get("emblem") ?? "",
  });
  let error: string | undefined;
  if (name.length < 3) error = "Guild name needs at least 3 characters";
  else if (tag.length < 2) error = "Tag needs 2–5 letters or numbers";
  return { name, tag, motto, description, joinMode, flag, error };
}

const FLAG_TYPES = ["image/webp", "image/jpeg", "image/png"];

/** The flag choice sent with the guild form: "design", or "photo" (+ an optional new file). */
async function readFlagPhoto(form: FormData) {
  const source = form.get("flag_source") === "photo" ? "photo" : "design";
  const file = form.get("flag_photo");
  if (!(file instanceof File) || file.size === 0) return { source, photo: null as null | { bytes: Buffer; type: string } };
  if (!FLAG_TYPES.includes(file.type)) return { source, error: "Use a JPG, PNG or WebP image for the flag" };
  if (file.size > 250_000) return { source, error: "Flag image too large" };
  return { source, photo: { bytes: Buffer.from(await file.arrayBuffer()), type: file.type } };
}

const nameTaken = (e: unknown) => e instanceof Error && /guilds_name_lower|duplicate key/.test(e.message);

export async function createGuild(_: FormState, form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const g = readGuildForm(form);
  if (g.error) return { error: g.error };
  const fp = await readFlagPhoto(form);
  if (fp.error) return { error: fp.error };
  if (fp.source === "photo" && !fp.photo) return { error: "Pick a photo for the flag, or switch to Design" };

  await ensureSchema();
  const sql = db();
  if (await membership(sql, user.id)) return { error: "Leave your current guild before founding a new one" };
  let id: number;
  try {
    const [row] = await sql<{ id: number }[]>`
      INSERT INTO guilds (name, tag, motto, description, join_mode, flag)
      VALUES (${g.name}, ${g.tag}, ${g.motto || null}, ${g.description || null}, ${g.joinMode}, ${sql.json(g.flag)})
      RETURNING id`;
    id = row.id;
  } catch (e) {
    if (nameTaken(e)) return { error: "A guild with that name already exists" };
    throw e;
  }
  await addMember(sql, id, user.id, "leader");
  if (fp.source === "photo" && fp.photo) {
    await sql`UPDATE guilds SET flag_img = ${fp.photo.bytes}, flag_type = ${fp.photo.type}, flag_updated_at = now() WHERE id = ${id}`;
  }
  revalidatePath("/", "layout");
  redirect(`/guilds/${id}`);
}

export async function updateGuild(guildId: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const m = await membership(sql, user.id);
  if (!m || m.guild_id !== guildId || m.role === "member") return { error: "Only the leader or officers can edit the guild" };
  const g = readGuildForm(form);
  if (g.error) return { error: g.error };
  const fp = await readFlagPhoto(form);
  if (fp.error) return { error: fp.error };
  if (fp.source === "photo" && !fp.photo) {
    const [has] = await sql`SELECT 1 FROM guilds WHERE id = ${guildId} AND flag_img IS NOT NULL`;
    if (!has) return { error: "Pick a photo for the flag, or switch to Design" };
  }
  try {
    await sql`
      UPDATE guilds SET name = ${g.name}, tag = ${g.tag}, motto = ${g.motto || null},
        description = ${g.description || null}, join_mode = ${g.joinMode}, flag = ${sql.json(g.flag)}
      WHERE id = ${guildId}`;
  } catch (e) {
    if (nameTaken(e)) return { error: "A guild with that name already exists" };
    throw e;
  }
  if (fp.source === "design") {
    await sql`UPDATE guilds SET flag_img = NULL, flag_type = NULL, flag_updated_at = NULL WHERE id = ${guildId}`;
  } else if (fp.photo) {
    await sql`UPDATE guilds SET flag_img = ${fp.photo.bytes}, flag_type = ${fp.photo.type}, flag_updated_at = now() WHERE id = ${guildId}`;
  }
  revalidatePath("/", "layout");
  return { ok: "Guild saved" };
}

export async function uploadGuildFlag(guildId: number, form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const m = await membership(sql, user.id);
  if (!m || m.guild_id !== guildId || m.role === "member") return { error: "Only the leader or officers can change the flag" };
  const file = form.get("flag");
  if (!(file instanceof File) || file.size === 0) return { error: "No image received" };
  if (!FLAG_TYPES.includes(file.type)) return { error: "Use a JPG, PNG or WebP image" };
  if (file.size > 250_000) return { error: "Image too large" };
  const bytes = Buffer.from(await file.arrayBuffer());
  await sql`
    UPDATE guilds SET flag_img = ${bytes}, flag_type = ${file.type}, flag_updated_at = now() WHERE id = ${guildId}`;
  revalidatePath("/", "layout");
  return { ok: "Flag uploaded" };
}

export async function removeGuildFlag(guildId: number): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const m = await membership(sql, user.id);
  if (!m || m.guild_id !== guildId || m.role === "member") return { error: "Only the leader or officers can change the flag" };
  await sql`UPDATE guilds SET flag_img = NULL, flag_type = NULL, flag_updated_at = NULL WHERE id = ${guildId}`;
  revalidatePath("/", "layout");
  return { ok: "Using the designed flag" };
}

/** Open guild: join now. Request guild: ask. Invite-only: refused unless invited. */
export async function joinGuild(guildId: number): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  await ensureSchema();
  const sql = db();
  if (await membership(sql, user.id)) return { error: "Leave your current guild first" };
  const [g] = await sql<{ join_mode: string }[]>`SELECT join_mode FROM guilds WHERE id = ${guildId}`;
  if (!g) return { error: "That guild no longer exists" };
  const [invited] = await sql`SELECT 1 FROM guild_invites WHERE guild_id = ${guildId} AND user_id = ${user.id}`;
  if (g.join_mode === "open" || invited) {
    await addMember(sql, guildId, user.id);
    revalidatePath("/", "layout");
    return { ok: "Welcome to the guild!" };
  }
  if (g.join_mode === "invite") return { error: "This guild is invite only" };
  await sql`INSERT INTO guild_requests (guild_id, user_id) VALUES (${guildId}, ${user.id}) ON CONFLICT DO NOTHING`;
  revalidatePath("/", "layout");
  return { ok: "Request sent" };
}

export async function cancelRequest(guildId: number): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  await db()`DELETE FROM guild_requests WHERE guild_id = ${guildId} AND user_id = ${user.id}`;
  revalidatePath("/", "layout");
  return { ok: "Request cancelled" };
}

export async function answerRequest(guildId: number, userId: number, accept: boolean): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const m = await membership(sql, user.id);
  if (!m || m.guild_id !== guildId || m.role === "member") return { error: "Only the leader or officers can answer requests" };
  const [req] = await sql`DELETE FROM guild_requests WHERE guild_id = ${guildId} AND user_id = ${userId} RETURNING 1`;
  if (!req) return { error: "That request was already answered" };
  if (accept) {
    if (await membership(sql, userId)) {
      revalidatePath("/", "layout");
      return { error: "They already joined another guild" };
    }
    await addMember(sql, guildId, userId);
  }
  revalidatePath("/", "layout");
  return { ok: accept ? "Accepted" : "Declined" };
}

export async function inviteToGuild(guildId: number, userId: number): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const m = await membership(sql, user.id);
  if (!m || m.guild_id !== guildId || m.role === "member") return { error: "Only the leader or officers can invite" };
  if (await membership(sql, userId)) return { error: "They're already in a guild" };
  // if they had asked to join, an invite from us is a yes
  const [asked] = await sql`DELETE FROM guild_requests WHERE guild_id = ${guildId} AND user_id = ${userId} RETURNING 1`;
  if (asked) {
    await addMember(sql, guildId, userId);
    revalidatePath("/", "layout");
    return { ok: "They had asked to join, so they're in" };
  }
  await sql`
    INSERT INTO guild_invites (guild_id, user_id, invited_by) VALUES (${guildId}, ${userId}, ${user.id})
    ON CONFLICT DO NOTHING`;
  revalidatePath("/", "layout");
  return { ok: "Invite sent" };
}

export async function cancelInvite(guildId: number, userId: number): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const m = await membership(sql, user.id);
  if (!m || m.guild_id !== guildId || m.role === "member") return { error: "Only the leader or officers can do that" };
  await sql`DELETE FROM guild_invites WHERE guild_id = ${guildId} AND user_id = ${userId}`;
  revalidatePath("/", "layout");
  return { ok: "Invite cancelled" };
}

export async function answerInvite(guildId: number, accept: boolean): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const [inv] = await sql`DELETE FROM guild_invites WHERE guild_id = ${guildId} AND user_id = ${user.id} RETURNING 1`;
  if (!inv) return { error: "That invite is no longer valid" };
  if (accept) {
    if (await membership(sql, user.id)) return { error: "Leave your current guild first" };
    await addMember(sql, guildId, user.id);
  }
  revalidatePath("/", "layout");
  return { ok: accept ? "Welcome to the guild!" : "Invite declined" };
}

export async function leaveGuild(): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const m = await membership(sql, user.id);
  if (!m) return { error: "You're not in a guild" };
  await removeMember(sql, m.guild_id, user.id);
  revalidatePath("/", "layout");
  return { ok: "You left the guild" };
}

/** Leader can kick anyone; officers can kick members. */
export async function kickMember(guildId: number, userId: number): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const me = await membership(sql, user.id);
  const them = await membership(sql, userId);
  if (!me || me.guild_id !== guildId || !them || them.guild_id !== guildId) return { error: "Not in this guild" };
  const allowed = (me.role === "leader" && userId !== user.id) || (me.role === "officer" && them.role === "member");
  if (!allowed) return { error: "You can't remove them" };
  await removeMember(sql, guildId, userId);
  revalidatePath("/", "layout");
  return { ok: "Removed from the guild" };
}

/** Leader only: make officer, make member, or hand over leadership. */
export async function setRole(guildId: number, userId: number, role: Role): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const me = await membership(sql, user.id);
  if (!me || me.guild_id !== guildId || me.role !== "leader") return { error: "Only the leader can change roles" };
  if (!["leader", "officer", "member"].includes(role)) return { error: "Unknown role" };
  if (userId === user.id) return { error: "Pick someone else" };
  const them = await membership(sql, userId);
  if (!them || them.guild_id !== guildId) return { error: "They're not in this guild" };
  if (role === "leader") {
    await sql`UPDATE guild_members SET role = 'officer' WHERE guild_id = ${guildId} AND user_id = ${user.id}`;
  }
  await sql`UPDATE guild_members SET role = ${role} WHERE guild_id = ${guildId} AND user_id = ${userId}`;
  revalidatePath("/", "layout");
  return { ok: role === "leader" ? "Leadership handed over" : role === "officer" ? "Promoted to officer" : "Now a member" };
}

export async function disbandGuild(guildId: number): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const me = await membership(sql, user.id);
  if (!me || me.guild_id !== guildId || me.role !== "leader") return { error: "Only the leader can disband the guild" };
  await sql`DELETE FROM guilds WHERE id = ${guildId}`;
  revalidatePath("/", "layout");
  redirect("/guilds");
}
