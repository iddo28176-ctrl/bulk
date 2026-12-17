import Link from "next/link";
import { getUser } from "@/lib/auth";
import { getBoard, PODIUM_POINTS, type Lifter } from "@/lib/stats";
import { getWorkouts } from "@/lib/workouts";
import Nav from "@/components/Nav";
import WorkoutCard from "@/components/WorkoutCard";
import { deleteWeighIn } from "./actions";
import WeightChart from "@/components/WeightChart";
import LogForm from "@/components/LogForm";
import Avatar from "@/components/Avatar";
import BulkFigure from "@/components/BulkFigure";
import RankBadge, { ScoreChip } from "@/components/RankBadge";

export const dynamic = "force-dynamic";

const fmt = (n: number | null, unit = " kg") =>
  n == null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(1)}${unit}`;
const short = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function Home() {
  const [user, { lifters, history, week }, { upcoming }] = await Promise.all([getUser(), getBoard(), getWorkouts()]);
  const nextWorkout = upcoming[0];
  const active = lifters.filter((l) => l.points.length > 0);
  const me = user ? lifters.find((l) => l.id === user.id) : undefined;
  const byId = new Map(lifters.map((l) => [l.id, l]));

  const weekly = [...active]
    .filter((l) => l.weekGain != null)
    .sort((a, b) => b.weekGain! - a.weekGain!);
  const allTime = [...active]
    .filter((l) => l.allTimeRank != null)
    .sort((a, b) => a.allTimeRank! - b.allTimeRank!);
  const scores = [...lifters]
    .filter((l) => l.scoreRank != null)
    .sort((a, b) => a.scoreRank! - b.scoreRank!);
  const leader = weekly[0];

  return (
    <main className="wrap">
      <header className="top">
        <h1>
          BULK<span>BOARD</span>
        </h1>
        {me ? (
          <Link href="/settings" className="me-chip" title="Profile settings">
            <Avatar name={me.name} color={me.color} url={me.avatarUrl} size={34} />
            <span>{me.name}</span>
            <RankBadge rank={me.allTimeRank} />
            <ScoreChip score={me.score} crowns={0} />
            <span className="gear" aria-hidden>⚙️</span>
          </Link>
        ) : (
          <Link href="/login" className="btn">
            Log in / Join
          </Link>
        )}
      </header>
      <Nav active="board" upcoming={upcoming.length} />

      {leader && leader.weekGain! > 0 && (
        <Link href={`/u/${leader.username}`} className="plain">
          <section className="champ card">
            <div className="champ-pic">
              <Avatar name={leader.name} color={leader.color} url={leader.avatarUrl} size={56} />
              <span className="crown">👑</span>
            </div>
            <div className="champ-text">
              <div className="label">Leading this week · +{PODIUM_POINTS[0]} pts on Saturday</div>
              <div className="champ-name" style={{ color: leader.color }}>
                {leader.name} <RankBadge rank={leader.allTimeRank} />
              </div>
              {leader.bio && <div className="muted small-text ellipsis">“{leader.bio}”</div>}
            </div>
            <div className="champ-num">{fmt(leader.weekGain)}</div>
          </section>
        </Link>
      )}

      {user && (
        <section className="card">
          <h2>Log today&apos;s weight</h2>
          <LogForm />
          {me?.goal != null && me.goalPct != null && (
            <div className="mini-goal">
              <div className="goalbar thin">
                <div style={{ width: `${me.goalPct}%`, background: me.color }} />
              </div>
              <span className="muted small-text">
                {me.goalPct}% to {me.goal.toFixed(1)} kg
              </span>
            </div>
          )}
        </section>
      )}

      {nextWorkout && (
        <section className="card">
          <h2>
            Next workout
            <Link href="/workouts" className="h2-link">
              {upcoming.length > 1 ? `+${upcoming.length - 1} more →` : "All →"}
            </Link>
          </h2>
          <WorkoutCard w={nextWorkout} people={new Map(lifters.map((l) => [l.id, l]))} meId={user?.id} />
        </section>
      )}

      <section className="card">
        <h2>The race</h2>
        {active.length === 0 ? (
          <p className="muted">No weigh-ins yet. Be the first on the board.</p>
        ) : (
          <WeightChart
            lifters={active.map((l) => ({
              id: l.id,
              name: l.name,
              color: l.color,
              avatarUrl: l.avatarUrl,
              points: l.points,
            }))}
            highlightId={user?.id}
          />
        )}
      </section>

      {active.length > 0 && (
        <section className="card">
          <h2>The lineup</h2>
          <div className="lineup">
            {[...active]
              .sort((x, y) => (x.allTimeRank ?? 99) - (y.allTimeRank ?? 99))
              .map((l) => (
                <Link key={l.id} href={`/u/${l.username}`} className="plain lineup-item">
                  <BulkFigure
                    style={l.figure}
                    weightKg={l.current}
                    heightCm={l.heightCm}
                    size={190}
                    crown={leader?.id === l.id && (leader.weekGain ?? 0) > 0}
                    title={`${l.name}, ${l.current?.toFixed(1)} kg`}
                  />
                  <span className="lineup-name" style={{ color: l.color }}>
                    {l.name}
                  </span>
                  <span className="lineup-sub">
                    <RankBadge rank={l.allTimeRank} /> {l.current?.toFixed(1)} kg
                  </span>
                </Link>
              ))}
          </div>
          {me && (
            <p className="muted small-text">
              Shaped by your height and weight. <Link href="/settings#figure">Customize yours →</Link>
            </p>
          )}
        </section>
      )}

      <div className="grid2">
        <Board
          title={`This week · ${short(week.start)}–${short(week.end)}`}
          note={`Top 3 on Saturday night get +${PODIUM_POINTS.join(" / +")} points`}
          rows={weekly}
          value={(l) => fmt(l.weekGain)}
          empty="Log a weigh-in this week to enter."
          podium
        />
        <Board
          title="Points"
          note="Earned by finishing weeks on the podium"
          rows={scores}
          value={(l) => `${l.score} pts`}
          sub={(l) => (l.crowns ? `👑 × ${l.crowns} weekly wins` : `${l.podiums} podium finishes`)}
          empty="First points are handed out Saturday night."
        />
        <Board
          title="All-time (% of start weight)"
          rows={allTime}
          value={(l) => fmt(l.totalGainPct, "%")}
          sub={(l) =>
            `${l.start?.toFixed(1)} → ${l.current?.toFixed(1)} kg` +
            (l.goalPct != null ? ` · ${l.goalPct}% to goal` : "")
          }
          empty="Needs at least two weigh-ins."
        />
        <section className="card">
          <h2>Hall of fame</h2>
          {history.length === 0 ? (
            <p className="muted">Weekly champions show up here.</p>
          ) : (
            <ul className="hof">
              {history.slice(0, 8).map((w) => {
                const champ = byId.get(w.podium[0].id);
                if (!champ) return null;
                return (
                  <li key={w.start}>
                    <span className="hof-week">
                      {short(w.start)}–{short(w.end)}
                    </span>
                    <Link href={`/u/${champ.username}`} className="plain who-link">
                      <Avatar name={champ.name} color={champ.color} url={champ.avatarUrl} size={24} />
                      <span style={{ color: champ.color }}>{champ.name}</span>
                    </Link>
                    <span className="val">{fmt(w.podium[0].gain)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {me && me.points.length > 0 && (
        <section className="card">
          <h2>My weigh-ins</h2>
          <ul className="history">
            {[...me.points].reverse().slice(0, 30).map((p) => (
              <li key={p.date}>
                <span>{p.date}</span>
                <strong>{p.weight.toFixed(1)} kg</strong>
                <form action={deleteWeighIn}>
                  <input type="hidden" name="date" value={p.date} />
                  <button className="ghost small" aria-label={`Delete ${p.date}`}>
                    ✕
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!user && (
        <p className="muted center">
          <Link href="/login">Join the board</Link> to start logging.
        </p>
      )}
    </main>
  );
}

function Board({
  title,
  note,
  rows,
  value,
  sub,
  empty,
  podium,
}: {
  title: string;
  note?: string;
  rows: Lifter[];
  value: (l: Lifter) => string;
  sub?: (l: Lifter) => string;
  empty: string;
  podium?: boolean;
}) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {note && <p className="muted small-text board-note">{note}</p>}
      {rows.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ol className="board">
          {rows.map((l, i) => (
            <li key={l.id} className={i < 3 ? `place-${i + 1}` : ""}>
              <span className="rank">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
              <Link href={`/u/${l.username}`} className="plain who-link">
                <Avatar name={l.name} color={l.color} url={l.avatarUrl} size={32} />
                <span className="name">
                  <span className="name-line">
                    <span style={{ color: l.color }}>{l.name}</span>
                    <RankBadge rank={l.allTimeRank} />
                  </span>
                  {sub && <small>{sub(l)}</small>}
                </span>
              </Link>
              <span className="val">
                {value(l)}
                {podium && i < 3 && l.weekGain! > 0 && <small className="pts">+{PODIUM_POINTS[i]} pts</small>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
