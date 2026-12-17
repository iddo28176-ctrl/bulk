import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getBoard } from "@/lib/stats";
import Avatar from "@/components/Avatar";
import { LinkSpinner } from "@/components/ui/LinkPending";
import RankBadge from "@/components/RankBadge";
import WavingFlag from "@/components/WavingFlag";
import WeightChart from "@/components/WeightChart";
import CreationsSection from "@/components/CreationsSection";
import { closetIds, creationsOf, hiddenIds, useCounts } from "@/lib/creations";
import { customId, isCustom } from "@/lib/creations-shared";
import FigureTimeline from "@/components/FigureTimeline";

export const dynamic = "force-dynamic";

const signed = (n: number | null, unit = " kg") =>
  n == null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(1)}${unit}`;
const short = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const MEDALS = ["🥇", "🥈", "🥉"];

export default async function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const [viewer, { lifters, history }] = await Promise.all([getUser(), getBoard()]);
  const l = lifters.find((x) => x.username.toLowerCase() === decodeURIComponent(username).toLowerCase());
  if (!l) notFound();
  const isMe = viewer?.id === l.id;
  const creations = await creationsOf(l.id);
  const [inCloset, hidden, uses] = await Promise.all([
    viewer ? closetIds(viewer.id) : Promise.resolve(new Set<number>()),
    viewer && !isMe ? hiddenIds(viewer.id) : Promise.resolve(new Set<number>()),
    useCounts(creations.map((c) => c.id)),
  ]);
  const viewerLifter = viewer ? lifters.find((x) => x.id === viewer.id) : undefined;
  const wearing = new Set(
    Object.values(viewerLifter?.figure ?? {})
      .filter((v): v is `c:${number}` => typeof v === "string" && isCustom(v))
      .map(customId),
  );

  const weekRank =
    l.weekGain == null
      ? null
      : [...lifters].filter((x) => x.weekGain != null).sort((a, b) => b.weekGain! - a.weekGain!)
          .findIndex((x) => x.id === l.id) + 1;

  const trophies = history.flatMap((w) => {
    const i = w.podium.findIndex((p) => p.id === l.id);
    return i === -1 ? [] : [{ week: w, place: i, gain: w.podium[i].gain, points: w.podium[i].points }];
  });

  return (
    <main className="wrap">
      <header className="top">
        <Link href="/" className="plain">
          <h1>
            BULK<span>BOARD</span>
          </h1>
        </Link>
        {isMe && (
          <Link href="/settings" className="btn">
            <LinkSpinner />
            Edit profile
          </Link>
        )}
      </header>

      <section className="card profile-head" style={{ borderTop: `4px solid ${l.color}` }}>
        <Avatar name={l.name} color={l.color} url={l.avatarUrl} size={96} />
        <div className="profile-meta">
          <div className="profile-name">
            {l.name}
          </div>
          <div className="muted">@{l.username} · joined {l.joined}</div>
          {l.guild && (
            <Link href={`/guilds/${l.guild.id}`} className="plain guild-chip">
              <WavingFlag url={l.guild.flagUrl} width={40} title={l.guild.name} />
              <span>
                <strong>{l.guild.name}</strong> <span className="guild-tag">[{l.guild.tag}]</span>
                <small>{l.guild.role === "leader" ? "👑 Leader" : l.guild.role === "officer" ? "⭐ Officer" : "Member"}</small>
              </span>
            </Link>
          )}
          <div className="badge-row">
            <RankBadge rank={l.allTimeRank} size="lg" />
            {l.score > 0 && <span className="score-chip lg">🏆 {l.score} pts</span>}
            {l.crowns > 0 && <span className="score-chip lg">👑 × {l.crowns}</span>}
          </div>
          {l.bio && <p className="motto">“{l.bio}”</p>}
        </div>
      </section>

      <div className="stats">
        <Stat label="Current" value={l.current == null ? "—" : `${l.current.toFixed(1)} kg`} />
        <Stat
          label="Total gain"
          value={signed(l.totalGain)}
          sub={l.totalGainPct != null ? signed(l.totalGainPct, "%") : undefined}
        />
        <Stat label="This week" value={signed(l.weekGain)} sub={weekRank ? `#${weekRank} so far` : undefined} />
        <Stat label="Points" value={String(l.score)} sub={`${l.podiums} podium finishes`} />
        {l.heightCm != null && <Stat label="Height" value={`${l.heightCm} cm`} />}
        {l.bmiNow != null && (
          <Stat
            label="BMI"
            value={l.bmiNow.toFixed(1)}
            sub={l.bmiStart != null ? `from ${l.bmiStart.toFixed(1)} (${signed(l.bmiNow - l.bmiStart, "")})` : undefined}
          />
        )}
      </div>

      <section className="card">
        <h2>Body {isMe && <Link href="/settings#figure" className="h2-link">customize</Link>}</h2>
        <FigureTimeline
          style={l.figure}
          parts={l.parts}
          points={l.points}
          heightCm={l.heightCm}
          goal={l.goal}
          crown={weekRank === 1 && (l.weekGain ?? 0) > 0}
        />
      </section>

      {l.goal != null && (
        <section className="card">
          <h2>Goal: {l.goal.toFixed(1)} kg</h2>
          <div className="goalbar">
            <div style={{ width: `${l.goalPct ?? 0}%`, background: l.color }} />
          </div>
          <p className="muted small-text">
            {l.goalPct == null
              ? "Log a weigh-in to start tracking."
              : l.goalPct >= 100
                ? "Goal smashed 🏆"
                : `${l.goalPct}% there · ${Math.abs(l.goal - (l.current ?? 0)).toFixed(1)} kg to go`}
          </p>
        </section>
      )}

      <section className="card">
        <h2>Progress</h2>
        {l.points.length === 0 ? (
          <p className="muted">No weigh-ins yet.</p>
        ) : (
          <WeightChart
            lifters={[{ id: l.id, name: l.name, color: l.color, avatarUrl: l.avatarUrl, points: l.points }]}
            highlightId={l.id}
            goal={l.goal}
          />
        )}
      </section>

      <CreationsSection
        creations={creations}
        owner={{ name: l.name, figure: l.figure, parts: l.parts, weight: l.current, height: l.heightCm }}
        isMe={isMe}
        loggedIn={!!viewer}
        inCloset={inCloset}
        hidden={hidden}
        wearing={wearing}
        uses={uses}
      />

      <section className="card">
        <h2>Trophy cabinet</h2>
        {trophies.length === 0 ? (
          <p className="muted">No podium finishes yet. Weeks end Saturday night.</p>
        ) : (
          <ul className="hof">
            {trophies.map((t) => (
              <li key={t.week.start}>
                <span className="trophy">{MEDALS[t.place]}</span>
                <span className="hof-week">
                  {short(t.week.start)}–{short(t.week.end)}
                </span>
                <span className="val">
                  {signed(t.gain)} <small className="pts">+{t.points} pts</small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card stat">
      <div className="label">{label}</div>
      <div className="stat-val">{value}</div>
      {sub && <div className="muted small-text">{sub}</div>}
    </div>
  );
}
