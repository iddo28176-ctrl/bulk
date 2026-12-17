import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getBoard } from "@/lib/stats";
import { computeGuilds, getGuildRows, getInvitesFrom, getMyRequests, getRequests, JOIN_MODES } from "@/lib/guilds";
import {
  answerRequest,
  cancelInvite,
  cancelRequest,
  disbandGuild,
  joinGuild,
  kickMember,
  leaveGuild,
  setRole,
} from "@/app/guild-actions";
import WavingFlag from "@/components/WavingFlag";
import ActionButton from "@/components/ActionButton";
import Avatar from "@/components/Avatar";
import Figure from "@/components/Figure";
import RankBadge from "@/components/RankBadge";
import WeightChart from "@/components/WeightChart";
import { InvitePicker } from "@/components/GuildClient";
import { CardPending, LinkSpinner } from "@/components/ui/LinkPending";

export const dynamic = "force-dynamic";

const pct = (n: number | null) => (n == null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(1)}%`);
const kg = (n: number | null) => (n == null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(1)} kg`);
const ROLE = { leader: "👑 Leader", officer: "⭐ Officer", member: "Member" } as const;

export default async function GuildPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const [user, board, rows] = await Promise.all([getUser(), getBoard(), getGuildRows()]);
  const { guilds } = computeGuilds(rows, board);
  const g = guilds.find((x) => x.id === id);
  if (!g) notFound();

  const me = user ? board.lifters.find((l) => l.id === user.id) : undefined;
  const myRole = me?.guild?.id === g.id ? me.guild.role : null;
  const staff = myRole === "leader" || myRole === "officer";
  const people = new Map(board.lifters.map((l) => [l.id, l]));
  const [requests, invites, myRequests] = await Promise.all([
    staff ? getRequests(g.id) : Promise.resolve([]),
    staff ? getInvitesFrom(g.id) : Promise.resolve([]),
    user ? getMyRequests(user.id) : Promise.resolve(new Set<number>()),
  ]);
  const invitedIds = new Set(invites.map((i) => i.user_id));
  const candidates = board.lifters
    .filter((l) => !l.guild && !invitedIds.has(l.id))
    .map((l) => ({ id: l.id, name: l.name, username: l.username }));
  const active = g.members.filter((m) => m.points.length > 0);

  return (
    <main className="wrap">
      <header className="top">
        <Link href="/" className="plain">
          <h1>
            BULK<span>BOARD</span>
          </h1>
        </Link>
        {staff && (
          <Link href={`/guilds/${g.id}/edit`} className="btn">
            <LinkSpinner />
            Edit guild
          </Link>
        )}
      </header>
      <p className="crumbs">
        <Link href="/guilds">← All guilds</Link>
      </p>

      <section className="card guild-hero" style={{ ["--guild" as string]: g.color }}>
        <WavingFlag url={g.flagUrl} width={180} title={g.name} />
        <div className="guild-hero-text">
          <h2 className="guild-title">
            {g.name} <span className="guild-tag">[{g.tag}]</span>
          </h2>
          {g.motto && <p className="motto">“{g.motto}”</p>}
          <div className="badge-row">
            <RankBadge rank={g.rank} size="lg" />
            {g.points > 0 && <span className="score-chip lg">🏆 {g.points} pts</span>}
            <span className={`mode-chip ${g.joinMode}`} title={JOIN_MODES[g.joinMode].hint}>
              {JOIN_MODES[g.joinMode].label}
            </span>
          </div>
          <div className="hero-actions">
            {user && !myRole && !me?.guild &&
              (myRequests.has(g.id) ? (
                <ActionButton action={cancelRequest.bind(null, g.id)} busyLabel="Cancelling…">
                  Requested · cancel
                </ActionButton>
              ) : g.joinMode !== "invite" ? (
                <ActionButton action={joinGuild.bind(null, g.id)} className="btn" busyLabel={g.joinMode === "open" ? "Joining…" : "Sending…"}>
                  {g.joinMode === "open" ? "Join guild" : "Request to join"}
                </ActionButton>
              ) : (
                <span className="muted small-text">Invite only: ask the leader for an invite.</span>
              ))}
            {user && !myRole && me?.guild && <span className="muted small-text">You&apos;re in another guild.</span>}
            {myRole && (
              <ActionButton action={leaveGuild} confirm="Tap again to leave" busyLabel="Leaving…">
                Leave guild
              </ActionButton>
            )}
          </div>
        </div>
      </section>

      {g.badges.length > 0 && (
        <section className="card">
          <h2>Badges</h2>
          <div className="guild-badges">
            {g.badges.map((b) => (
              <div key={b.label} className="guild-badge">
                <span className="gb-icon">{b.icon}</span>
                <span>
                  <strong>{b.label}</strong>
                  <small>{b.hint}</small>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="stats">
        <Stat label="Members" value={String(g.members.length)} sub={`${g.active} with progress`} />
        <Stat label="Average gain" value={pct(g.avgPct)} sub="per member, all-time" />
        <Stat label="Total gained" value={kg(g.totalGain)} sub="all members" />
        <Stat label="This week" value={kg(g.weekAvg)} sub="avg per member" />
      </div>

      {g.description && (
        <section className="card">
          <h2>About</h2>
          <p className="full-desc">{g.description}</p>
        </section>
      )}

      {g.members.length > 0 && (
        <section className="card">
          <h2>The squad</h2>
          <div className="lineup">
            {g.members.map((m) => (
              <Link key={m.id} href={`/u/${m.username}`} className="plain lineup-item">
                <CardPending />
                <Figure style={m.figure} parts={m.parts} weightKg={m.current} heightCm={m.heightCm} size={170} crown={m.guild?.role === "leader"} />
                <span className="lineup-name">{m.name}</span>
                <span className="lineup-sub">{ROLE[m.guild!.role]}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <h2>Members · {g.members.length}</h2>
        <ul className="people member-list">
          {g.members.map((m) => {
            const role = m.guild!.role;
            const isMe = m.id === user?.id;
            return (
              <li key={m.id}>
                <Link href={`/u/${m.username}`} className="plain who-link">
                  <Avatar name={m.name} color={m.color} url={m.avatarUrl} size={34} />
                  <span className="name">
                    {m.name}
                    <small>
                      {ROLE[role]} · {pct(m.totalGainPct)}
                    </small>
                  </span>
                </Link>
                {!isMe && (myRole === "leader" || (myRole === "officer" && role === "member")) && (
                  <span className="row-btns member-actions">
                    {myRole === "leader" && role === "member" && (
                      <ActionButton action={setRole.bind(null, g.id, m.id, "officer")} busyLabel="…">
                        ⭐ Make officer
                      </ActionButton>
                    )}
                    {myRole === "leader" && role === "officer" && (
                      <>
                        <ActionButton action={setRole.bind(null, g.id, m.id, "leader")} confirm="Tap again: hand over" busyLabel="…">
                          👑 Make leader
                        </ActionButton>
                        <ActionButton action={setRole.bind(null, g.id, m.id, "member")} busyLabel="…">
                          Demote
                        </ActionButton>
                      </>
                    )}
                    <ActionButton action={kickMember.bind(null, g.id, m.id)} confirm="Tap again to remove" busyLabel="Removing…">
                      Remove
                    </ActionButton>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {staff && (
        <section className="card">
          <h2>Join requests · {requests.length}</h2>
          {requests.length === 0 ? (
            <p className="muted small-text">No one is waiting.</p>
          ) : (
            <ul className="people member-list">
              {requests.map((r) => {
                const p = people.get(r.user_id);
                if (!p) return null;
                return (
                  <li key={r.user_id}>
                    <Link href={`/u/${p.username}`} className="plain who-link">
                      <Avatar name={p.name} color={p.color} url={p.avatarUrl} size={34} />
                      <span className="name">
                        {p.name}
                        <small>{pct(p.totalGainPct)} all-time</small>
                      </span>
                    </Link>
                    <span className="row-btns member-actions">
                      <ActionButton action={answerRequest.bind(null, g.id, r.user_id, true)} className="btn small" busyLabel="Accepting…">
                        Accept
                      </ActionButton>
                      <ActionButton action={answerRequest.bind(null, g.id, r.user_id, false)} busyLabel="Declining…">
                        Decline
                      </ActionButton>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          <h2 className="sub-h2">Invite people</h2>
          <InvitePicker guildId={g.id} people={candidates} />
          {invites.length > 0 && (
            <ul className="people member-list pending-invites">
              {invites.map((i) => {
                const p = people.get(i.user_id);
                if (!p) return null;
                return (
                  <li key={i.user_id}>
                    <span className="who-link">
                      <Avatar name={p.name} color={p.color} url={p.avatarUrl} size={28} />
                      <span className="name">
                        {p.name}
                        <small>Invite sent</small>
                      </span>
                    </span>
                    <ActionButton action={cancelInvite.bind(null, g.id, i.user_id)} busyLabel="…">
                      Cancel
                    </ActionButton>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {active.length > 0 && (
        <section className="card">
          <h2>Members&apos; race</h2>
          <WeightChart
            lifters={active.map((m) => ({ id: m.id, name: m.name, color: m.color, avatarUrl: m.avatarUrl, points: m.points }))}
            highlightId={user?.id}
          />
        </section>
      )}

      {myRole === "leader" && (
        <div className="center">
          <ActionButton action={disbandGuild.bind(null, g.id)} confirm="Tap again: disband for everyone" busyLabel="Disbanding…">
            🗑 Disband guild
          </ActionButton>
        </div>
      )}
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
