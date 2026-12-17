import Link from "next/link";
import { getUser } from "@/lib/auth";
import { getBoard } from "@/lib/stats";
import { computeGuilds, getGuildRows, getInvitesFor, getMyRequests, guildSeries, JOIN_MODES, type GuildStat } from "@/lib/guilds";
import { defaultFlag } from "@/lib/flag";
import { answerInvite, cancelRequest, createGuild, joinGuild } from "@/app/guild-actions";
import WavingFlag from "@/components/WavingFlag";
import ActionButton from "@/components/ActionButton";
import GuildForm from "@/components/GuildForm";
import WeightChart from "@/components/WeightChart";
import RankBadge from "@/components/RankBadge";
import { AvatarStack } from "@/components/WorkoutCard";
import { CardPending } from "@/components/ui/LinkPending";

export const dynamic = "force-dynamic";

const pct = (n: number | null) => (n == null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(1)}%`);
const kg = (n: number | null) => (n == null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(1)} kg`);
const short = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function GuildsPage() {
  const [user, board, rows] = await Promise.all([getUser(), getBoard(), getGuildRows()]);
  const { guilds, history, weekLeader } = computeGuilds(rows, board);
  const me = user ? board.lifters.find((l) => l.id === user.id) : undefined;
  const myGuild = me?.guild ? guilds.find((g) => g.id === me.guild!.id) : undefined;
  const [invites, requested] = user ? await Promise.all([getInvitesFor(user.id), getMyRequests(user.id)]) : [[], new Set<number>()];
  const byId = new Map(guilds.map((g) => [g.id, g]));
  const people = new Map(board.lifters.map((l) => [l.id, l]));
  const ranked = guilds.filter((g) => g.rank != null).sort((a, b) => a.rank! - b.rank!);
  const byPoints = guilds.filter((g) => g.points > 0).sort((a, b) => b.points - a.points || b.crowns - a.crowns);
  const charted = guilds
    .map((g) => ({ id: g.id, name: `[${g.tag}] ${g.name}`, color: g.color, avatarUrl: g.flagUrl, points: guildSeries(g) }))
    .filter((s) => s.points.length > 0);

  return (
    <main className="wrap">
      <header className="top">
        <Link href="/" className="plain">
          <h1>
            BULK<span>BOARD</span>
          </h1>
        </Link>
      </header>

      {invites.length > 0 && (
        <section className="card invites">
          <h2>You&apos;re invited</h2>
          <ul className="people">
            {invites.map((inv) => {
              const g = byId.get(inv.guild_id);
              if (!g) return null;
              const by = inv.invited_by ? people.get(inv.invited_by) : null;
              return (
                <li key={g.id} className="invite-item">
                  <WavingFlag url={g.flagUrl} width={44} title={g.name} />
                  <span className="name">
                    <Link href={`/guilds/${g.id}`}>
                      {g.name} <span className="guild-tag">[{g.tag}]</span>
                    </Link>
                    {by && <small>Invited by {by.name}</small>}
                  </span>
                  <span className="row-btns">
                    <ActionButton action={answerInvite.bind(null, g.id, true)} className="btn small" busyLabel="Joining…">
                      Join
                    </ActionButton>
                    <ActionButton action={answerInvite.bind(null, g.id, false)} busyLabel="Declining…">
                      Decline
                    </ActionButton>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {myGuild ? (
        <Link href={`/guilds/${myGuild.id}`} className="plain">
          <section className="card my-guild" style={{ ["--guild" as string]: myGuild.color }}>
            <CardPending />
            <WavingFlag url={myGuild.flagUrl} width={84} title={myGuild.name} />
            <div className="champ-text">
              <div className="label">Your guild</div>
              <div className="champ-name">
                {myGuild.name} <span className="guild-tag">[{myGuild.tag}]</span>
              </div>
              <div className="badge-row">
                <RankBadge rank={myGuild.rank} />
                {myGuild.points > 0 && <span className="score-chip">🏆 {myGuild.points} pts</span>}
                <span className="muted small-text">{myGuild.members.length} members</span>
              </div>
            </div>
          </section>
        </Link>
      ) : user ? (
        <details className="card post-box guild-form-card" open={guilds.length === 0}>
          <summary>
            <span className="plus">＋</span> Found a guild
          </summary>
          <div className="post-body">
            <GuildForm
              action={createGuild}
              initial={{ name: "", tag: "", motto: "", description: "", joinMode: "request", flag: defaultFlag() }}
              submitLabel="Found guild"
              busyLabel="Founding…"
            />
          </div>
        </details>
      ) : (
        <p className="card muted">
          <Link href="/login">Log in</Link> to found or join a guild.
        </p>
      )}

      {weekLeader && (
        <Link href={`/guilds/${weekLeader.id}`} className="plain">
          <section className="champ card">
            <WavingFlag url={weekLeader.flagUrl} width={60} title={weekLeader.name} />
            <div className="champ-text">
              <div className="label">Best guild this week</div>
              <div className="champ-name">{weekLeader.name}</div>
              <div className="muted small-text">[{weekLeader.tag}] · +3 guild pts if it holds</div>
            </div>
            <div className="champ-num">
              {kg(weekLeader.weekAvg)}
              <small>per member</small>
            </div>
          </section>
        </Link>
      )}

      <section className="card">
        <h2>Guild leaderboard</h2>
        <p className="muted small-text board-note">Ranked by the average % each member has gained, so small guilds can win too</p>
        {ranked.length === 0 ? (
          <p className="muted">No guild has two weigh-ins from a member yet.</p>
        ) : (
          <ol className="board">
            {ranked.map((g, i) => (
              <GuildRow key={g.id} g={g} place={i} value={pct(g.avgPct)} sub={`${g.members.length} members · ${kg(g.totalGain)} total`} />
            ))}
          </ol>
        )}
      </section>

      {charted.length > 0 && (
        <section className="card">
          <h2>The guild race</h2>
          <WeightChart lifters={charted} unit="%" />
        </section>
      )}

      <div className="grid2">
        <section className="card">
          <h2>Guild points</h2>
          <p className="muted small-text board-note">Top 3 guilds each week get +3 / +2 / +1</p>
          {byPoints.length === 0 ? (
            <p className="muted">First guild points are handed out Saturday night.</p>
          ) : (
            <ol className="board">
              {byPoints.map((g, i) => (
                <GuildRow key={g.id} g={g} place={i} value={`${g.points} pts`} sub={g.crowns ? `👑 × ${g.crowns} weekly wins` : `${g.podiums} podiums`} />
              ))}
            </ol>
          )}
        </section>
        <section className="card">
          <h2>Guild hall of fame</h2>
          {history.length === 0 ? (
            <p className="muted">Weekly guild champions show up here.</p>
          ) : (
            <ul className="hof">
              {history.slice(0, 8).map((w) => {
                const g = byId.get(w.podium[0].id);
                if (!g) return null;
                return (
                  <li key={w.start}>
                    <span className="hof-week">{short(w.start)}</span>
                    <Link href={`/guilds/${g.id}`} className="plain who-link">
                      <WavingFlag url={g.flagUrl} width={26} title={g.name} />
                      <span>{g.name}</span>
                    </Link>
                    <span className="val">{kg(w.podium[0].avg)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <h2>All guilds</h2>
        {guilds.length === 0 ? (
          <p className="muted">No guilds yet. Found the first one!</p>
        ) : (
          <div className="guild-grid">
            {guilds.map((g) => {
              const mine = myGuild?.id === g.id;
              const asked = requested.has(g.id);
              return (
                <article key={g.id} className="guild-card">
                  <Link href={`/guilds/${g.id}`} className="plain guild-card-top">
                    <CardPending />
                    <WavingFlag url={g.flagUrl} width={64} title={g.name} />
                    <div className="min0">
                      <h3>
                        {g.name} <span className="guild-tag">[{g.tag}]</span>
                      </h3>
                      {g.motto && <p className="muted small-text ellipsis">“{g.motto}”</p>}
                      <div className="badge-row">
                        <span className={`mode-chip ${g.joinMode}`}>{JOIN_MODES[g.joinMode].label}</span>
                        {g.badges.slice(0, 4).map((b) => (
                          <span key={b.label} className="badge-icon" title={`${b.label}: ${b.hint}`}>
                            {b.icon}
                          </span>
                        ))}
                      </div>
                    </div>
                  </Link>
                  <div className="guild-card-foot">
                    <span className="going-line">
                      <AvatarStack ids={g.members.map((m) => m.id)} people={people} max={5} />
                      <span className="muted small-text">{g.members.length}</span>
                    </span>
                    {user && !mine && !me?.guild && (
                      asked ? (
                        <ActionButton action={cancelRequest.bind(null, g.id)} busyLabel="Cancelling…">
                          Requested · cancel
                        </ActionButton>
                      ) : g.joinMode === "invite" ? (
                        <span className="muted small-text">Invite only</span>
                      ) : (
                        <ActionButton
                          action={joinGuild.bind(null, g.id)}
                          className="btn small"
                          busyLabel={g.joinMode === "open" ? "Joining…" : "Sending…"}
                        >
                          {g.joinMode === "open" ? "Join" : "Request to join"}
                        </ActionButton>
                      )
                    )}
                    {mine && <span className="host-tag">Your guild</span>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

function GuildRow({ g, place, value, sub }: { g: GuildStat; place: number; value: string; sub: string }) {
  return (
    <li className={place < 3 ? `place-${place + 1}` : ""}>
      <span className="rank">{["🥇", "🥈", "🥉"][place] ?? place + 1}</span>
      <Link href={`/guilds/${g.id}`} className="plain who-link">
        <CardPending />
        <WavingFlag url={g.flagUrl} width={34} title={g.name} />
        <span className="name">
          <span className="name-line">
            {g.name} <span className="guild-tag">[{g.tag}]</span>
            {g.badges.slice(0, 3).map((b) => (
              <span key={b.label} className="badge-icon" title={`${b.label}: ${b.hint}`}>
                {b.icon}
              </span>
            ))}
          </span>
          <small>{sub}</small>
        </span>
      </Link>
      <span className="val">{value}</span>
    </li>
  );
}
