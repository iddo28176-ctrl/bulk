"use server";

import { revalidatePath } from "next/cache";
import { db, ensureSchema } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { sanitizeFigure } from "@/lib/figure";
import { ALL_KINDS, SLOT_FOR_KIND, sanitizeCreationData, type Kind } from "@/lib/creations-shared";

type Result = { error?: string; ok?: string; id?: number };

const cleanName = (v: unknown) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 32);

/** Create or update one of your creations. Updates show up for everyone using it. */
export async function saveCreation(kind: string, name: string, data: unknown, id?: number, wear = false): Promise<Result> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  if (!ALL_KINDS.includes(kind as Kind)) return { error: "Unknown kind" };
  const k = kind as Kind;
  const n = cleanName(name);
  if (n.length < 1) return { error: "Give it a name" };
  const clean = sanitizeCreationData(k, data);
  if (!clean) return { error: k === "anim" ? "An animation needs at least 2 frames" : k === "pose" ? "That pose isn't valid" : "Draw something first" };

  await ensureSchema();
  const sql = db();
  let cid = id;
  if (id) {
    const rows = await sql`
      UPDATE creations SET name = ${n}, data = ${sql.json(clean as never)}, updated_at = now()
      WHERE id = ${id} AND owner_id = ${user.id} AND kind = ${k} AND deleted_at IS NULL RETURNING id`;
    if (rows.length === 0) return { error: "You can only edit your own creations" };
  } else {
    const [count] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM creations WHERE owner_id = ${user.id} AND deleted_at IS NULL`;
    if (count.n >= 150) return { error: "You've reached 150 creations. Delete some first." };
    const [row] = await sql<{ id: number }[]>`
      INSERT INTO creations (owner_id, kind, name, data) VALUES (${user.id}, ${k}, ${n}, ${sql.json(clean as never)}) RETURNING id`;
    cid = row.id;
  }
  if (wear && cid) await setSlot(user.id, SLOT_FOR_KIND[k], `c:${cid}`);
  revalidatePath("/", "layout");
  return { ok: "Saved", id: cid };
}

async function setSlot(userId: number, slot: string, value: string) {
  const sql = db();
  const [u] = await sql<{ figure: unknown; color: string | null }[]>`SELECT figure, color FROM users WHERE id = ${userId}`;
  const fig = sanitizeFigure({ ...(u?.figure as object), [slot]: value }, u?.color ?? "#ff6b2c");
  await sql`UPDATE users SET figure = ${sql.json(fig)} WHERE id = ${userId}`;
}

/** Put a creation on your figure (yours or one from your closet). */
export async function wearCreation(id: number): Promise<Result> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const [c] = await sql<{ kind: Kind; owner_id: number | null }[]>`
    SELECT kind, owner_id FROM creations WHERE id = ${id} AND deleted_at IS NULL`;
  if (!c) return { error: "That creation is gone" };
  if (c.owner_id !== user.id) {
    await sql`INSERT INTO creation_closet (user_id, creation_id) VALUES (${user.id}, ${id}) ON CONFLICT DO NOTHING`;
  }
  await setSlot(user.id, SLOT_FOR_KIND[c.kind], `c:${id}`);
  revalidatePath("/", "layout");
  return { ok: "Wearing it" };
}

/** Soft delete: gone for everyone new, but people already wearing it keep it. */
export async function deleteCreation(id: number): Promise<Result> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const rows = await db()`
    UPDATE creations SET deleted_at = now() WHERE id = ${id} AND owner_id = ${user.id} AND deleted_at IS NULL RETURNING id`;
  if (rows.length === 0) return { error: "You can only delete your own creations" };
  revalidatePath("/", "layout");
  return { ok: "Deleted" };
}

/** "Use": add someone's creation to your closet so it shows in your customizer. */
export async function useCreation(id: number): Promise<Result> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  const [c] = await sql<{ owner_id: number | null }[]>`SELECT owner_id FROM creations WHERE id = ${id} AND deleted_at IS NULL`;
  if (!c) return { error: "That creation is gone" };
  if (c.owner_id === user.id) return { error: "It's already yours" };
  await sql`DELETE FROM creation_hidden WHERE user_id = ${user.id} AND creation_id = ${id}`;
  await sql`INSERT INTO creation_closet (user_id, creation_id) VALUES (${user.id}, ${id}) ON CONFLICT DO NOTHING`;
  revalidatePath("/", "layout");
  return { ok: "Added to your closet" };
}

export async function unuseCreation(id: number): Promise<Result> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  await db()`DELETE FROM creation_closet WHERE user_id = ${user.id} AND creation_id = ${id}`;
  revalidatePath("/", "layout");
  return { ok: "Removed from your closet" };
}

/** Hide a creation from your view (and your closet). */
export async function hideCreation(id: number): Promise<Result> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const sql = db();
  await sql`DELETE FROM creation_closet WHERE user_id = ${user.id} AND creation_id = ${id}`;
  await sql`INSERT INTO creation_hidden (user_id, creation_id) VALUES (${user.id}, ${id}) ON CONFLICT DO NOTHING`;
  revalidatePath("/", "layout");
  return { ok: "Hidden" };
}

export async function unhideCreation(id: number): Promise<Result> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  await db()`DELETE FROM creation_hidden WHERE user_id = ${user.id} AND creation_id = ${id}`;
  revalidatePath("/", "layout");
  return { ok: "Shown again" };
}
