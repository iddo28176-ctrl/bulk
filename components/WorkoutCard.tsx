import Link from "next/link";
import Avatar from "./Avatar";
import RsvpButtons from "./RsvpButtons";
import { CardPending } from "./ui/LinkPending";
import { dateBadge, isPast, whenLabel, type RsvpStatus, type Workout } from "@/lib/workouts";

export type Person = { id: number; username: string; name: string; color: string; avatarUrl: string | null };

export function rsvpSummary(w: Workout, meId?: number) {
  const counts: Record<RsvpStatus, number> = { going: 0, maybe: 0, no: 0 };
  for (const r of w.rsvps) counts[r.status]++;
  const mine = meId ? (w.rsvps.find((r) => r.userId === meId)?.status ?? null) : null;
  return { counts, mine };
}

export function AvatarStack({ ids, people, max = 6 }: { ids: number[]; people: Map<number, Person>; max?: number }) {
  const shown = ids.slice(0, max);
  return (
    <span className="avatar-stack">
      {shown.map((id) => {
        const p = people.get(id);
        return p ? <Avatar key={id} name={p.name} color={p.color} url={p.avatarUrl} size={26} /> : null;
      })}
      {ids.length > max && <span className="stack-more">+{ids.length - max}</span>}
    </span>
  );
}

/** A workout in a list: date block, title, when/where, who's going, and the RSVP buttons. */
export default function WorkoutCard({
  w,
  people,
  meId,
}: {
  w: Workout;
  people: Map<number, Person>;
  meId?: number;
}) {
  const badge = dateBadge(w.startsAt);
  const host = people.get(w.hostId);
  const { counts, mine } = rsvpSummary(w, meId);
  const going = w.rsvps.filter((r) => r.status === "going").map((r) => r.userId);
  const over = isPast(w);

  return (
    <article className={`workout ${over ? "over" : ""}`}>
      <Link href={`/workouts/${w.id}`} className="plain workout-top">
        <CardPending />
        <div className="date-badge" style={{ borderColor: host?.color }}>
          <span className="db-wd">{badge.weekday}</span>
          <span className="db-day">{badge.day}</span>
          <span className="db-mon">{badge.month}</span>
        </div>
        <div className="workout-main">
          <h3>{w.title}</h3>
          <div className="workout-meta">
            🕒 {whenLabel(w.startsAt)}
            {w.location && <> · 📍 {w.location}</>}
          </div>
          {w.description && <p className="workout-desc clamp">{w.description}</p>}
          <div className="workout-who">
            {host && (
              <span className="muted small-text">
                by <strong>{host.name}</strong>
              </span>
            )}
            {going.length > 0 && (
              <span className="going-line">
                <AvatarStack ids={going} people={people} />
                <span className="muted small-text">
                  {going.length} {over ? "came" : "going"}
                </span>
              </span>
            )}
          </div>
        </div>
      </Link>
      {!over &&
        (meId ? (
          <RsvpButtons workoutId={w.id} mine={mine} counts={counts} />
        ) : (
          <p className="muted small-text">
            <Link href="/login">Log in</Link> to say if you&apos;re coming.
          </p>
        ))}
    </article>
  );
}
