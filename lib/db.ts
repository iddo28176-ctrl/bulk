import postgres from "postgres";

type Sql = ReturnType<typeof postgres>;

const g = globalThis as unknown as { _sql?: Sql; _schema?: Promise<void> };

/** Lazily-created Postgres client (reused across hot reloads / warm serverless calls). */
export function db(): Sql {
  if (!g._sql) {
    const raw = process.env.DATABASE_URL?.trim().replace(/^["']|["']$/g, "");
    if (!raw) throw new Error("DATABASE_URL is not set (add it in Vercel → Settings → Environment Variables)");
    // Neon's copy-paste string ends with channel_binding=require, which the
    // postgres driver would forward to the server as an unknown setting. Drop it.
    const u = new URL(raw);
    u.searchParams.delete("channel_binding");
    const url = u.toString();
    const local = /localhost|127\.0\.0\.1/.test(url);
    g._sql = postgres(url, {
      ssl: local ? false : "require",
      max: 1, // serverless: keep it tiny
      prepare: false, // required for pooled (pgbouncer) connections
    });
  }
  return g._sql;
}

/**
 * Creates / upgrades the tables the first time the app talks to the database.
 * Every statement is idempotent, so it is safe on an existing database.
 */
export function ensureSchema(): Promise<void> {
  if (!g._schema) {
    const sql = db();
    g._schema = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS users (
          id            SERIAL PRIMARY KEY,
          username      TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
        )`;
      // Profile customization (added in v2)
      await sql`
        ALTER TABLE users
          ADD COLUMN IF NOT EXISTS display_name      TEXT,
          ADD COLUMN IF NOT EXISTS bio               TEXT,
          ADD COLUMN IF NOT EXISTS color             TEXT,
          ADD COLUMN IF NOT EXISTS goal_kg           NUMERIC(5,2),
          ADD COLUMN IF NOT EXISTS height_cm         NUMERIC(4,1),
          ADD COLUMN IF NOT EXISTS figure            JSONB,
          ADD COLUMN IF NOT EXISTS avatar            BYTEA,
          ADD COLUMN IF NOT EXISTS avatar_type       TEXT,
          ADD COLUMN IF NOT EXISTS avatar_updated_at TIMESTAMPTZ`;
      await sql`
        CREATE TABLE IF NOT EXISTS weigh_ins (
          id         SERIAL PRIMARY KEY,
          user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          weight_kg  NUMERIC(5,2) NOT NULL,
          logged_on  DATE NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (user_id, logged_on)
        )`;
      // Group workouts (added in v6)
      await sql`
        CREATE TABLE IF NOT EXISTS workouts (
          id          SERIAL PRIMARY KEY,
          host_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title       TEXT NOT NULL,
          description TEXT,
          location    TEXT,
          starts_at   TIMESTAMPTZ NOT NULL,
          created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        )`;
      // soft delete, so a deleted workout can be brought back with Undo (v7)
      await sql`ALTER TABLE workouts ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ`;
      // Guilds (v8)
      await sql`
        CREATE TABLE IF NOT EXISTS guilds (
          id              SERIAL PRIMARY KEY,
          name            TEXT NOT NULL,
          tag             TEXT NOT NULL,
          motto           TEXT,
          description     TEXT,
          join_mode       TEXT NOT NULL DEFAULT 'request' CHECK (join_mode IN ('open', 'request', 'invite')),
          flag            JSONB,
          flag_img        BYTEA,
          flag_type       TEXT,
          flag_updated_at TIMESTAMPTZ,
          created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
        )`;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS guilds_name_lower ON guilds (lower(name))`;
      await sql`
        CREATE TABLE IF NOT EXISTS guild_members (
          guild_id  INT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
          user_id   INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
          role      TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'officer', 'member')),
          joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (guild_id, user_id)
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS guild_requests (
          guild_id   INT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
          user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (guild_id, user_id)
        )`;
      // User creations: drawn items, poses, animations (v9)
      await sql`
        CREATE TABLE IF NOT EXISTS creations (
          id         SERIAL PRIMARY KEY,
          owner_id   INT REFERENCES users(id) ON DELETE SET NULL,
          kind       TEXT NOT NULL,
          name       TEXT NOT NULL,
          data       JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          deleted_at TIMESTAMPTZ
        )`;
      await sql`CREATE INDEX IF NOT EXISTS creations_owner ON creations (owner_id)`;
      await sql`
        CREATE TABLE IF NOT EXISTS creation_closet (
          user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          creation_id INT NOT NULL REFERENCES creations(id) ON DELETE CASCADE,
          added_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, creation_id)
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS creation_hidden (
          user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          creation_id INT NOT NULL REFERENCES creations(id) ON DELETE CASCADE,
          PRIMARY KEY (user_id, creation_id)
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS guild_invites (
          guild_id   INT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
          user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          invited_by INT REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (guild_id, user_id)
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS workout_rsvps (
          workout_id INT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
          user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          status     TEXT NOT NULL CHECK (status IN ('going', 'maybe', 'no')),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (workout_id, user_id)
        )`;
    })().catch((e) => {
      g._schema = undefined; // retry next time
      throw e;
    });
  }
  return g._schema;
}
