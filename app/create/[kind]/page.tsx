import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getBoard } from "@/lib/stats";
import { creationsById, creationsOf } from "@/lib/creations";
import { ALL_KINDS, type Kind } from "@/lib/creations-shared";
import CreationEditor from "@/components/editors/CreationEditor";
import type { Pose } from "@/lib/rig";

const NEW_TITLE: Record<Kind, string> = {
  head: "Draw your own hair or hat",
  extra: "Draw something for your head",
  face: "Draw your own face",
  item: "Draw something to hold",
  tail: "Draw your own tail",
  top: "Draw your own top",
  bottom: "Draw your own bottoms",
  sticker: "Draw a sticker",
  pose: "Make a pose",
  anim: "Make an animation",
};

export const dynamic = "force-dynamic";

export default async function CreatePage({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ id?: string }>;
}) {
  const { kind } = await params;
  const { id } = await searchParams;
  if (!ALL_KINDS.includes(kind as Kind)) notFound();
  const k = kind as Kind;
  const user = await getUser();
  if (!user) redirect("/login");

  const [{ lifters }, mine] = await Promise.all([getBoard(), creationsOf(user.id)]);
  const me = lifters.find((l) => l.id === user.id);
  if (!me) redirect("/login");

  let existing: { id: number; name: string; data: unknown } | null = null;
  if (id) {
    const c = (await creationsById([Number(id)])).get(Number(id));
    if (!c || c.ownerId !== user.id || c.kind !== k || c.deleted) redirect(`/create/${k}`);
    existing = { id: c.id, name: c.name, data: c.data };
  }
  const savedPoses = mine.filter((c) => c.kind === "pose").map((c) => ({ id: c.id, name: c.name, pose: c.data as Pose }));

  return (
    <main className="wrap settings create-page">
      <header className="top">
        <Link href="/" className="plain">
          <h1>
            BULK<span>BOARD</span>
          </h1>
        </Link>
      </header>
      <p className="crumbs">
        <Link href="/settings#figure">← Back to your figure</Link>
      </p>
      <section className="card">
        <h2>{existing ? `Edit “${existing.name}”` : NEW_TITLE[k]}</h2>
        <CreationEditor
          key={existing?.id ?? "new"}
          kind={k}
          existing={existing}
          style={me.figure}
          parts={me.parts}
          weightKg={me.current}
          heightCm={me.heightCm}
          savedPoses={savedPoses}
        />
      </section>
    </main>
  );
}
