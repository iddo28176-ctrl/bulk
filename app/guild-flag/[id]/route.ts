import { db, ensureSchema } from "@/lib/db";

/** Serves an uploaded guild flag. URLs carry ?v=<timestamp>, so they can be cached forever. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  await ensureSchema();
  const [row] = await db()<{ flag_img: Buffer | null; flag_type: string | null }[]>`
    SELECT flag_img, flag_type FROM guilds WHERE id = ${id}`;
  if (!row?.flag_img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.flag_img), {
    headers: { "Content-Type": row.flag_type ?? "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
