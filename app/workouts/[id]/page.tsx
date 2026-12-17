import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getBoard } from "@/lib/stats";
import { getWorkout, isPast, RSVP_OPTIONS, whenLabel, dateBadge } from "@/lib/workouts";
import { deleteWorkout } from "@/app/actions";
import Nav from "@/components/Nav";
import Avatar from "@/components/Avatar";
import BulkFigure from "@/components/BulkFigure";
import RsvpButtons from "@/components/RsvpButtons";
import { rsvpSummary } from "@/components/WorkoutCard";

export const dynamic = "force-dynamic";

export default async function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const [user, { lifters }, w] = await Promise.all([getUser(), getBoard(), getWorkout(id)]);
  if (!w) notFound();
  const people = new Map(lifters.map((l) => [l.id, l]));
  const host = people.get(w.hostId);
  const { counts, mine } = rsvpSummary(w, user?.id);
  const over = isPast(w);
  const badge = dateBadge(w.startsAt);
  const goingPeople = w.rsvps
    .filter((r) => r.status === "going")
    .map((r) => people.get(r.userId))
    .filter((p) => p != null);

  return (
    <main className="wrap">
      <header className="top">
        <Link href="/" className="plain">
          <h1>
            BULK<span>BOARD</span>
          </h1>
        </Link>
      </header>
      <Nav active="workouts" />
      <p className="crumbs">
        <Link href="/workouts">← All workouts</Link>
      </p>

      <section className="card workout-hero" style={{ borderTop: `4px solid ${host?.color ?? "var(--accent)"}` }}>
        <div className="workout-top">
          <div className="date-badge big" style={{ borderColor: host?.color }}>
            <span className="db-wd">{badge.weekday}</span>
            <span className="db-day">{badge.day}</span>
            <span className="db-mon">{badge.month}</span>
          </div>
          <div className="workout-main">
            <h2 className="workout-title">{w.title}</h2>
            <div className="workout-meta">
              🕒 {whenLabel(w.startsAt)}
              {w.location && <> · 📍 {w.location}</>}
            </div>
            {host && (
              <Link href={`/u/${host.username}`} className="plain host-line">
                <Avatar name={host.name} color={host.color} url={host.avatarUrl} size={24} />
                <span>
                  Posted by <strong style={{ color: host.color }}>{host.name}</strong>
                </span>
              </Link>
            )}
          </div>
        </div>
        {w.description && <p className="workout-desc full-desc">{w.description}</p>}

        {over ? (
          <p className="muted">This one&apos;s done ✅</p>
        ) : user ? (
          <RsvpButtons workoutId={w.id} mine={mine} counts={counts} big />
        ) : (
          <p className="muted">
            <Link href="/login">Log in</Link> to say if you&apos;re coming.
          </p>
        )}
      </section>

      {goingPeople.length > 0 && (
        <section className="card">
          <h2>{over ? "The squad that showed up" : "The squad"}</h2>
          <div className="lineup squad">
            {goingPeople.map((p) => (
              <Link key={p.id} href={`/u/${p.username}`} className="plain lineup-item">
                <BulkFigure style={p.figure} weightKg={p.current} heightCm={p.heightCm} size={150} />
                <span className="lineup-name" style={{ color: p.color }}>
                  {p.name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="rsvp-cols">
        {RSVP_OPTIONS.map((o) => {
          const list = w.rsvps.filter((r) => r.status === o.key);
          return (
            <section key={o.key} className={`card rsvp-col ${o.key}`}>
              <h2>
                {o.emoji} {o.label} · {list.length}
              </h2>
              {list.length === 0 ? (
                <p className="muted small-text">Nobody yet</p>
              ) : (
                <ul className="people">
                  {list.map((r) => {
                    const p = people.get(r.userId);
                    if (!p) return null;
                    return (
                      <li key={r.userId}>
                        <Link href={`/u/${p.username}`} className="plain who-link">
                          <Avatar name={p.name} color={p.color} url={p.avatarUrl} size={28} />
                          <span style={{ color: p.color }}>{p.name}</span>
                          {r.userId === w.hostId && <span className="host-tag">host</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {user?.id === w.hostId && (
        <details className="center confirm-delete">
          <summary className="ghost small">🗑 Delete this workout</summary>
          <form action={deleteWorkout}>
            <input type="hidden" name="id" value={w.id} />
            <span className="muted small-text">This removes it for everyone. </span>
            <button className="btn btn-danger small">Yes, delete it</button>
          </form>
        </details>
      )}
    </main>
  );
}
