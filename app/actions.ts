"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, ensureSchema } from "@/lib/db";
import { createSession, destroySession, getUser } from "@/lib/auth";
import { FIGURE_KEYS, sanitizeFigure } from "@/lib/figure";
import { leaveAnyGuild } from "@/lib/guild-ops";

export type FormState = { error?: string; ok?: string } | undefined;

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

export async function register(_: FormState, form: FormData): Promise<FormState> {
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!USERNAME_RE.test(username))
    return { error: "Username: 3–20 letters, numbers or _" };
  if (password.length < 6) return { error: "Password must be at least 6 characters" };

  await ensureSchema();
  const sql = db();
  const hash = await bcrypt.hash(password, 10);
  const rows = await sql<{ id: number }[]>`
    INSERT INTO users (username, password_hash) VALUES (${username}, ${hash})
    ON CONFLICT (username) DO NOTHING RETURNING id`;
  if (rows.length === 0) return { error: "That username is taken" };

  await createSession({ id: rows[0].id, username });
  redirect("/");
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");

  await ensureSchema();
  const sql = db();
  const [user] = await sql<{ id: number; username: string; password_hash: string }[]>`
    SELECT id, username, password_hash FROM users WHERE lower(username) = lower(${username})`;
  if (!user || !(await bcrypt.compare(password, user.password_hash)))
    return { error: "Wrong username or password" };

  await createSession({ id: user.id, username: user.username });
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function logWeight(_: FormState, form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };

  const weight = Number(String(form.get("weight") ?? "").replace(",", "."));
  const date = String(form.get("date") ?? "");
  if (!Number.isFinite(weight) || weight < 30 || weight > 300)
    return { error: "Weight should be between 30 and 300 kg" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))
    return { error: "Pick a valid date" };
  if (Date.parse(date) > Date.now() + 86_400_000) return { error: "No logging the future 😉" };

  await ensureSchema();
  // One weigh-in per day: logging the same day again overwrites it.
  await db()`
    INSERT INTO weigh_ins (user_id, weight_kg, logged_on)
    VALUES (${user.id}, ${weight.toFixed(2)}, ${date})
    ON CONFLICT (user_id, logged_on) DO UPDATE SET weight_kg = EXCLUDED.weight_kg`;

  revalidatePath("/");
  return { ok: `Logged ${weight.toFixed(1)} kg 💪` };
}

/* ---------------- Profile customization ---------------- */

const clean = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max);

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };

  const displayName = clean(form.get("display_name"), 24);
  const bio = clean(form.get("bio"), 80);
  const color = String(form.get("color") ?? "");
  const goalRaw = String(form.get("goal") ?? "").replace(",", ".").trim();
  const goal = goalRaw === "" ? null : Number(goalRaw);
  const heightRaw = String(form.get("height") ?? "").replace(",", ".").trim();
  const height = heightRaw === "" ? null : Number(heightRaw);

  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { error: "Pick a valid color" };
  if (goal != null && (!Number.isFinite(goal) || goal < 30 || goal > 300))
    return { error: "Goal weight should be between 30 and 300 kg" };
  if (height != null && (!Number.isFinite(height) || height < 120 || height > 230))
    return { error: "Height should be between 120 and 230 cm" };

  await ensureSchema();
  await db()`
    UPDATE users SET
      display_name = ${displayName || null},
      bio          = ${bio || null},
      color        = ${color.toLowerCase()},
      goal_kg      = ${goal == null ? null : goal.toFixed(2)},
      height_cm    = ${height == null ? null : height.toFixed(1)}
    WHERE id = ${user.id}`;

  revalidatePath("/", "layout");
  return { ok: "Profile saved ✅" };
}

const AVATAR_TYPES = ["image/webp", "image/jpeg", "image/png"];
const AVATAR_MAX_BYTES = 200_000; // the browser shrinks it to ~10–30 KB before upload

export async function uploadAvatar(form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const file = form.get("avatar");
  if (!(file instanceof File) || file.size === 0) return { error: "No image received" };
  if (!AVATAR_TYPES.includes(file.type)) return { error: "Use a JPG, PNG or WebP image" };
  if (file.size > AVATAR_MAX_BYTES) return { error: "Image too large" };

  const bytes = Buffer.from(await file.arrayBuffer());
  await ensureSchema();
  await db()`
    UPDATE users SET avatar = ${bytes}, avatar_type = ${file.type}, avatar_updated_at = now()
    WHERE id = ${user.id}`;
  revalidatePath("/", "layout");
  return { ok: "Picture updated 📸" };
}

export async function removeAvatar(): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  await db()`
    UPDATE users SET avatar = NULL, avatar_type = NULL, avatar_updated_at = NULL WHERE id = ${user.id}`;
  revalidatePath("/", "layout");
  return { ok: "Picture removed" };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  if (next.length < 6) return { error: "New password must be at least 6 characters" };

  const sql = db();
  const [row] = await sql<{ password_hash: string }[]>`
    SELECT password_hash FROM users WHERE id = ${user.id}`;
  if (!row || !(await bcrypt.compare(current, row.password_hash)))
    return { error: "Current password is wrong" };

  await sql`UPDATE users SET password_hash = ${await bcrypt.hash(next, 10)} WHERE id = ${user.id}`;
  return { ok: "Password changed 🔒" };
}

export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  if (String(form.get("confirm") ?? "").trim() !== user.username)
    return { error: `Type ${user.username} to confirm` };

  await leaveAnyGuild(user.id); // hands leadership on, or disbands an empty guild
  await db()`DELETE FROM users WHERE id = ${user.id}`; // weigh-ins cascade
  await destroySession();
  redirect("/");
}

export async function updateFigure(_: FormState, form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const fig = sanitizeFigure(Object.fromEntries(FIGURE_KEYS.map((k) => [k, form.get(k)])), "#ff6b2c");
  if (fig.a === fig.b) return { error: "Pick two different colors" };
  await ensureSchema();
  const sql = db();
  await sql`UPDATE users SET figure = ${sql.json(fig)} WHERE id = ${user.id}`;
  revalidatePath("/", "layout");
  return { ok: "Looking swole 💪" };
}

export async function deleteWeighIn(date: string): Promise<FormState & { weight?: number }> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const [row] = await db()<{ weight: string }[]>`
    DELETE FROM weigh_ins WHERE user_id = ${user.id} AND logged_on = ${date} RETURNING weight_kg::text AS weight`;
  revalidatePath("/", "layout");
  if (!row) return { error: "That weigh-in was already gone" };
  return { ok: "Deleted", weight: Number(row.weight) };
}

/** Undo for deleteWeighIn: puts the same weight back on the same day. */
export async function restoreWeighIn(date: string, weight: number): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(weight)) return { error: "Bad weigh-in" };
  await db()`
    INSERT INTO weigh_ins (user_id, weight_kg, logged_on) VALUES (${user.id}, ${weight.toFixed(2)}, ${date})
    ON CONFLICT (user_id, logged_on) DO UPDATE SET weight_kg = EXCLUDED.weight_kg`;
  revalidatePath("/", "layout");
  return { ok: "Restored" };
}

/* ---------------- Workouts ---------------- */

export async function createWorkout(_: FormState, form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };

  const title = clean(form.get("title"), 60);
  const description = String(form.get("description") ?? "")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "") // keep line breaks
    .trim()
    .slice(0, 600);
  const location = clean(form.get("location"), 60);
  const startsAt = new Date(String(form.get("starts_at") ?? ""));

  if (title.length < 2) return { error: "Give the workout a name" };
  if (Number.isNaN(startsAt.getTime())) return { error: "Pick a date and time" };
  if (startsAt.getTime() < Date.now() - 3_600_000) return { error: "That time is in the past" };
  if (startsAt.getTime() > Date.now() + 365 * 86_400_000) return { error: "Pick a date within the next year" };

  await ensureSchema();
  const sql = db();
  const [w] = await sql<{ id: number }[]>`
    INSERT INTO workouts (host_id, title, description, location, starts_at)
    VALUES (${user.id}, ${title}, ${description || null}, ${location || null}, ${startsAt})
    RETURNING id`;
  // the host is going, obviously
  await sql`INSERT INTO workout_rsvps (workout_id, user_id, status) VALUES (${w.id}, ${user.id}, 'going')`;

  revalidatePath("/", "layout");
  redirect(`/workouts/${w.id}`);
}

const RSVP_KEYS = ["going", "maybe", "no"] as const;

/** Set your answer; picking the answer you already have clears it. */
export async function setRsvp(workoutId: number, status: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  if (!RSVP_KEYS.includes(status as (typeof RSVP_KEYS)[number])) return { error: "Unknown answer" };

  await ensureSchema();
  const sql = db();
  const [w] = await sql<{ starts_at: Date }[]>`SELECT starts_at FROM workouts WHERE id = ${workoutId}`;
  if (!w) return { error: "That workout was deleted" };
  if (new Date(w.starts_at).getTime() < Date.now() - 3 * 3_600_000) return { error: "This workout is over" };

  const [cur] = await sql<{ status: string }[]>`
    SELECT status FROM workout_rsvps WHERE workout_id = ${workoutId} AND user_id = ${user.id}`;
  if (cur?.status === status) {
    await sql`DELETE FROM workout_rsvps WHERE workout_id = ${workoutId} AND user_id = ${user.id}`;
  } else {
    await sql`
      INSERT INTO workout_rsvps (workout_id, user_id, status) VALUES (${workoutId}, ${user.id}, ${status})
      ON CONFLICT (workout_id, user_id) DO UPDATE SET status = EXCLUDED.status, updated_at = now()`;
  }
  revalidatePath("/", "layout");
  return { ok: "Saved" };
}

/** Soft delete (host only). Undo calls restoreWorkout. */
export async function deleteWorkout(id: number): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  const rows = await db()`
    UPDATE workouts SET deleted_at = now()
    WHERE id = ${id} AND host_id = ${user.id} AND deleted_at IS NULL RETURNING id`;
  if (rows.length === 0) return { error: "Only the person who posted it can delete it" };
  revalidatePath("/", "layout");
  return { ok: "Workout deleted" };
}

export async function restoreWorkout(id: number): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Log in first" };
  await db()`UPDATE workouts SET deleted_at = NULL WHERE id = ${id} AND host_id = ${user.id}`;
  revalidatePath("/", "layout");
  return { ok: "Workout restored" };
}
