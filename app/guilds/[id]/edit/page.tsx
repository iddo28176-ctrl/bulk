import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getBoard } from "@/lib/stats";
import { getGuildRows } from "@/lib/guilds";
import { updateGuild } from "@/app/guild-actions";
import GuildForm from "@/components/GuildForm";

export const dynamic = "force-dynamic";

export default async function EditGuildPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const [user, board, rows] = await Promise.all([getUser(), getBoard(), getGuildRows()]);
  const g = rows.find((r) => r.id === id);
  if (!g) notFound();
  const me = user ? board.lifters.find((l) => l.id === user.id) : undefined;
  if (!me || me.guild?.id !== id || me.guild.role === "member") redirect(`/guilds/${id}`);

  return (
    <main className="wrap settings">
      <header className="top">
        <Link href="/" className="plain">
          <h1>
            BULK<span>BOARD</span>
          </h1>
        </Link>
      </header>
      <p className="crumbs">
        <Link href={`/guilds/${id}`}>← Back to {g.name}</Link>
      </p>

      <section className="card guild-form-card">
        <h2>Edit guild</h2>
        <GuildForm
          action={updateGuild.bind(null, id)}
          initial={{
            name: g.name,
            tag: g.tag,
            motto: g.motto ?? "",
            description: g.description ?? "",
            joinMode: g.joinMode,
            flag: g.flag,
          }}
          uploadedFlagUrl={g.hasUpload ? g.flagUrl : null}
          submitLabel="Save guild"
          busyLabel="Saving…"
        />
      </section>
    </main>
  );
}
