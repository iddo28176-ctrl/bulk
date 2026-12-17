import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getBoard } from "@/lib/stats";
import { getGuildRows } from "@/lib/guilds";
import { removeGuildFlag, updateGuild } from "@/app/guild-actions";
import GuildForm from "@/components/GuildForm";
import { FlagUpload } from "@/components/GuildClient";
import ActionButton from "@/components/ActionButton";
import WavingFlag from "@/components/WavingFlag";

export const dynamic = "force-dynamic";

export default async function EditGuildPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const [user, board, rows] = await Promise.all([getUser(), getBoard(), getGuildRows()]);
  const g = rows.find((r) => r.id === id);
  if (!g) notFound();
  const me = user ? board.lifters.find((l) => l.id === user.id) : undefined;
  if (!me || me.guild?.id !== id || me.guild.role === "member") redirect(`/guilds/${id}`);

  return (
    <main className="wrap narrow">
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

      <section className="card">
        <h2>Flag photo</h2>
        <p className="muted small-text">Upload any picture (a logo, your gym, a meme) and it becomes the waving flag.</p>
        <div className="flag-upload-row">
          {g.hasUpload && <WavingFlag url={g.flagUrl} width={90} title={g.name} />}
          <div className="stack-tight">
            <FlagUpload guildId={id} />
            {g.hasUpload && (
              <ActionButton action={removeGuildFlag.bind(null, id)} busyLabel="Removing…">
                Use the designed flag instead
              </ActionButton>
            )}
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Guild profile</h2>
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
