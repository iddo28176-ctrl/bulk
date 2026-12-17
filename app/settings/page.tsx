import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getBoard } from "@/lib/stats";
import { logout } from "../actions";
import FigureCustomizer, { type OwnedCreation } from "@/components/FigureCustomizer";
import { closetOf, creationsOf } from "@/lib/creations";
import { AvatarForm, DangerZone, PasswordForm, ProfileForm } from "@/components/SettingsForms";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  const me = (await getBoard()).lifters.find((l) => l.id === user.id);
  if (!me) redirect("/login");
  const [mine, closet] = await Promise.all([creationsOf(user.id), closetOf(user.id)]);
  const seen = new Set<number>();
  const creations: OwnedCreation[] = [];
  for (const c of [...mine.map((c) => ({ ...c, mine: true })), ...closet.map((c) => ({ ...c, mine: false }))]) {
    if (!seen.has(c.id)) {
      seen.add(c.id);
      creations.push(c);
    }
  }
  // keep anything still worn, even if its creator deleted it
  for (const c of Object.values(me.parts)) {
    if (c && !seen.has(c.id)) {
      seen.add(c.id);
      creations.push({ ...c, mine: c.ownerId === user.id });
    }
  }

  return (
    <main className="wrap settings">
      <header className="top">
        <Link href="/" className="plain">
          <h1>
            BULK<span>BOARD</span>
          </h1>
        </Link>
        <form action={logout}>
          <button className="ghost">Log out</button>
        </form>
      </header>

      <p className="crumbs">
        <Link href="/">← Board</Link> · <Link href={`/u/${me.username}`}>View my profile</Link>
      </p>

      <div className="settings-grid">
      <section className="card s-pic">
        <h2>Profile picture</h2>
        <AvatarForm name={me.name} color={me.color} url={me.avatarUrl} />
      </section>

      <section className="card s-profile">
        <h2>Profile</h2>
        <ProfileForm
          username={me.username}
          displayName={me.name === me.username ? "" : me.name}
          bio={me.bio ?? ""}
          color={me.color}
          goal={me.goal}
          heightCm={me.heightCm}
        />
      </section>

      <section className="card s-figure" id="figure">
        <h2>Your figure</h2>
        <FigureCustomizer creations={creations} initial={me.figure} weightKg={me.current} heightCm={me.heightCm} goal={me.goal} />
      </section>

      <section className="card s-pw">
        <h2>Change password</h2>
        <PasswordForm />
      </section>

      <section className="card danger s-danger">
        <h2>Delete account</h2>
        <DangerZone username={me.username} />
      </section>
      </div>
    </main>
  );
}
