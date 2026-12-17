import "server-only";
import { db, ensureSchema } from "./db";
import { CUSTOM_SLOTS, type FigureStyle } from "./figure";
import { isCustom, customId, sanitizeCreationData, type Creation, type Kind, type Parts } from "./creations-shared";

type Row = { id: number; kind: Kind; name: string; owner_id: number | null; data: unknown; deleted_at: string | null };

function toCreation(r: Row): (Creation & { deleted: boolean }) | null {
  const data = sanitizeCreationData(r.kind, r.data);
  if (!data) return null;
  return { id: r.id, kind: r.kind, name: r.name, ownerId: r.owner_id, data, deleted: r.deleted_at != null } as Creation & { deleted: boolean };
}

/** Fetch creations by id. Deleted ones are still returned: people already wearing them keep them. */
export async function creationsById(ids: number[]) {
  const uniq = [...new Set(ids)].filter((n) => Number.isInteger(n) && n > 0);
  if (uniq.length === 0) return new Map<number, Creation & { deleted: boolean }>();
  await ensureSchema();
  const rows = await db()<Row[]>`
    SELECT id, kind, name, owner_id, data, deleted_at::text FROM creations WHERE id = ANY(${uniq})`;
  const out = new Map<number, Creation & { deleted: boolean }>();
  for (const r of rows) {
    const c = toCreation(r);
    if (c) out.set(c.id, c);
  }
  return out;
}

/** The creation ids a figure references. */
export function referencedIds(fig: FigureStyle) {
  return CUSTOM_SLOTS.map((s) => fig[s] as string).filter(isCustom).map(customId);
}

/** Resolve a figure's "c:<id>" slots to creations, checking each kind fits its slot. */
export function partsFor(fig: FigureStyle, all: Map<number, Creation>): Parts {
  const parts: Parts = {};
  for (const slot of CUSTOM_SLOTS) {
    const v = fig[slot] as string;
    if (!isCustom(v)) continue;
    const c = all.get(customId(v));
    if (!c) continue;
    const fits = slot === "pose" ? c.kind === "pose" || c.kind === "anim" : c.kind === slot;
    if (fits) parts[slot] = c;
  }
  return parts;
}

/** A person's own creations (not deleted), newest first. */
export async function creationsOf(ownerId: number) {
  await ensureSchema();
  const rows = await db()<Row[]>`
    SELECT id, kind, name, owner_id, data, deleted_at::text FROM creations
    WHERE owner_id = ${ownerId} AND deleted_at IS NULL ORDER BY updated_at DESC`;
  return rows.map(toCreation).filter((c): c is Creation & { deleted: boolean } => c != null);
}

/** Creations someone added to their closet with "Use" (excluding deleted and hidden ones). */
export async function closetOf(userId: number) {
  await ensureSchema();
  const rows = await db()<Row[]>`
    SELECT c.id, c.kind, c.name, c.owner_id, c.data, c.deleted_at::text
    FROM creation_closet cc JOIN creations c ON c.id = cc.creation_id
    WHERE cc.user_id = ${userId} AND c.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM creation_hidden h WHERE h.user_id = ${userId} AND h.creation_id = c.id)
    ORDER BY cc.added_at DESC`;
  return rows.map(toCreation).filter((c): c is Creation & { deleted: boolean } => c != null);
}

export async function closetIds(userId: number) {
  const rows = await db()<{ creation_id: number }[]>`SELECT creation_id FROM creation_closet WHERE user_id = ${userId}`;
  return new Set(rows.map((r) => r.creation_id));
}

export async function hiddenIds(userId: number) {
  const rows = await db()<{ creation_id: number }[]>`SELECT creation_id FROM creation_hidden WHERE user_id = ${userId}`;
  return new Set(rows.map((r) => r.creation_id));
}

/** How many people use each creation (closet adds), for the Creations cards. */
export async function useCounts(ids: number[]) {
  if (ids.length === 0) return new Map<number, number>();
  const rows = await db()<{ creation_id: number; n: number }[]>`
    SELECT creation_id, count(*)::int AS n FROM creation_closet WHERE creation_id = ANY(${ids}) GROUP BY creation_id`;
  return new Map(rows.map((r) => [r.creation_id, r.n]));
}
