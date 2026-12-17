import { db, ensureSchema } from "@/lib/db";

/** Serves a user's profile picture. URLs carry ?v=<timestamp>, so they can be cached forever. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });

  await ensureSchema();
  const [row] = await db()<{ avatar: Buffer | null; avatar_type: string | null }[]>`
    SELECT avatar, avatar_type FROM users WHERE id = ${id}`;
  if (!row?.avatar) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(row.avatar), {
    headers: {
      "Content-Type": row.avatar_type ?? "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
