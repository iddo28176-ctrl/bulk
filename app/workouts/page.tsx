import Link from "next/link";
import { getUser } from "@/lib/auth";
import { getBoard } from "@/lib/stats";
import { getWorkouts } from "@/lib/workouts";
import WorkoutCard, { type Person } from "@/components/WorkoutCard";
import NewWorkoutForm from "@/components/NewWorkoutForm";
import { HideIfRemoved } from "@/components/WorkoutDelete";

export const dynamic = "force-dynamic";

export default async function WorkoutsPage() {
  const [user, { lifters }, { upcoming, past }] = await Promise.all([getUser(), getBoard(), getWorkouts()]);
  const people = new Map<number, Person>(lifters.map((l) => [l.id, l]));

  return (
    <main className="wrap">
      <header className="top">
        <Link href="/" className="plain">
          <h1>
            BULK<span>BOARD</span>
          </h1>
        </Link>
        {!user && (
          <Link href="/login" className="btn">
            Log in / Join
          </Link>
        )}
      </header>

      {user && (
        <details className="card post-box" open={upcoming.length === 0}>
          <summary>
            <span className="plus">＋</span> Post a workout
          </summary>
          <div className="post-body">
            <NewWorkoutForm />
          </div>
        </details>
      )}

      <section className="card">
        <h2>Coming up</h2>
        {upcoming.length === 0 ? (
          <p className="muted">Nothing planned yet. {user ? "Post the first one 👆" : ""}</p>
        ) : (
          <div className="workout-list">
            {upcoming.map((w) => (
              <HideIfRemoved key={w.id} id={w.id}>
                <WorkoutCard w={w} people={people} meId={user?.id} />
              </HideIfRemoved>
            ))}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section className="card">
          <h2>Past workouts</h2>
          <div className="workout-list">
            {past.map((w) => (
              <HideIfRemoved key={w.id} id={w.id}>
                <WorkoutCard w={w} people={people} meId={user?.id} />
              </HideIfRemoved>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
