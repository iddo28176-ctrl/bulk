import { db, ensureSchema } from "./db";

export type RsvpStatus = "going" | "maybe" | "no";

export const RSVP_OPTIONS: { key: RsvpStatus; emoji: string; label: string }[] = [
  { key: "going", emoji: "💪", label: "Going" },
  { key: "maybe", emoji: "🤔", label: "Maybe" },
  { key: "no", emoji: "😴", label: "Can't" },
];

export type Workout = {
  id: number;
  hostId: number;
  title: string;
  description: string | null;
  location: string | null;
  startsAt: string; // ISO
  rsvps: { userId: number; status: RsvpStatus }[];
};

/** Times are shown in the group's timezone (same setting as the weekly points). */
export const TZ = process.env.BOARD_TIMEZONE || "Asia/Jerusalem";

type Row = {
  id: number;
  host_id: number;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: Date;
  rsvps: { userId: number; status: RsvpStatus }[] | null;
};

function toWorkout(r: Row): Workout {
  return {
    id: r.id,
    hostId: r.host_id,
    title: r.title,
    description: r.description,
    location: r.location,
    startsAt: new Date(r.starts_at).toISOString(),
    rsvps: r.rsvps ?? [],
  };
}

const BASE = (sql: ReturnType<typeof db>) => sql`
  SELECT w.id, w.host_id, w.title, w.description, w.location, w.starts_at,
         (SELECT json_agg(json_build_object('userId', r.user_id, 'status', r.status) ORDER BY r.updated_at)
            FROM workout_rsvps r WHERE r.workout_id = w.id) AS rsvps
  FROM workouts w`;

/** Upcoming (incl. ones that started in the last 3 hours) and recent past workouts. */
export async function getWorkouts(): Promise<{ upcoming: Workout[]; past: Workout[] }> {
  await ensureSchema();
  const sql = db();
  const upcoming = await sql<Row[]>`
    ${BASE(sql)} WHERE w.deleted_at IS NULL AND w.starts_at >= now() - interval '3 hours' ORDER BY w.starts_at ASC LIMIT 30`;
  const past = await sql<Row[]>`
    ${BASE(sql)} WHERE w.deleted_at IS NULL AND w.starts_at < now() - interval '3 hours' ORDER BY w.starts_at DESC LIMIT 10`;
  return { upcoming: upcoming.map(toWorkout), past: past.map(toWorkout) };
}

export async function getWorkout(id: number): Promise<Workout | null> {
  if (!Number.isInteger(id)) return null;
  await ensureSchema();
  const sql = db();
  const [row] = await sql<Row[]>`${BASE(sql)} WHERE w.id = ${id} AND w.deleted_at IS NULL`;
  return row ? toWorkout(row) : null;
}

/* ---------- date formatting in the group's timezone ---------- */

const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

export function whenLabel(iso: string) {
  const d = new Date(iso);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);
  const today = dayKey(new Date());
  const tomorrow = dayKey(new Date(Date.now() + 86_400_000));
  const k = dayKey(d);
  const day =
    k === today
      ? "Today"
      : k === tomorrow
        ? "Tomorrow"
        : new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(d);
  return `${day} · ${time}`;
}

export function dateBadge(iso: string) {
  const d = new Date(iso);
  return {
    day: new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric" }).format(d),
    month: new Intl.DateTimeFormat("en-GB", { timeZone: TZ, month: "short" }).format(d).toUpperCase(),
    weekday: new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short" }).format(d).toUpperCase(),
  };
}

export const isPast = (w: Workout) => new Date(w.startsAt).getTime() < Date.now() - 3 * 3_600_000;
