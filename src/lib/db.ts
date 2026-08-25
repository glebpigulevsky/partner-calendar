import { createClient, type Client, type ResultSet } from "@libsql/client";
import path from "path";
import fs from "fs";

// Local dev uses a file database (data/app.db) with zero setup.
// In production set TURSO_DATABASE_URL (libsql://...) and TURSO_AUTH_TOKEN.
const globalForDb = globalThis as unknown as {
  __db?: Client;
  __dbReady?: Promise<void>;
};

function createDb(): Client {
  const url = process.env.TURSO_DATABASE_URL ?? "file:data/app.db";
  if (url.startsWith("file:")) {
    const dataDir = path.join(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  }
  return createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
}

async function init(db: Client): Promise<void> {
  await db.batch(
    [
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        email TEXT,                    -- Google account email; NULL for guests / unclaimed slots
        google_sub TEXT,               -- Google account id; NULL for guests / unclaimed slots
        picture TEXT,                  -- avatar URL from Google
        is_guest INTEGER NOT NULL DEFAULT 0,
        onboarded INTEGER NOT NULL DEFAULT 0  -- 1 once the user has chosen their name
      )`,
      `CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        expires_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS availability (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        date TEXT NOT NULL,            -- YYYY-MM-DD (local)
        am TEXT CHECK (am IN ('free','busy')),  -- first half of the day (NULL = unset)
        pm TEXT CHECK (pm IN ('free','busy')),  -- second half of the day (NULL = unset)
        note TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (user_id, date)
      )`,
      `CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        date TEXT,                     -- YYYY-MM-DD (local), NULL = unscheduled idea
        start_time TEXT,               -- HH:MM, optional
        end_time TEXT,                 -- HH:MM, optional
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
        created_by INTEGER NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE TABLE IF NOT EXISTS event_comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id),
        body TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE INDEX IF NOT EXISTS idx_availability_date ON availability(date)`,
      `CREATE INDEX IF NOT EXISTS idx_events_date ON events(date)`,
      `CREATE INDEX IF NOT EXISTS idx_event_comments_event ON event_comments(event_id)`,
    ],
    "write"
  );

  // Migrate pre-half-day schema (single `status` column) to am/pm columns.
  const legacy = await db.execute(
    "SELECT COUNT(*) AS n FROM pragma_table_info('availability') WHERE name = 'status'"
  );
  if (Number(legacy.rows[0].n) > 0) {
    await db.batch(
      [
        `CREATE TABLE availability_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          date TEXT NOT NULL,
          am TEXT CHECK (am IN ('free','busy')),
          pm TEXT CHECK (pm IN ('free','busy')),
          note TEXT,
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE (user_id, date)
        )`,
        `INSERT INTO availability_new (id, user_id, date, am, pm, note, updated_at)
         SELECT id, user_id, date, status, status, note, updated_at FROM availability`,
        `DROP TABLE availability`,
        `ALTER TABLE availability_new RENAME TO availability`,
        `CREATE INDEX IF NOT EXISTS idx_availability_date ON availability(date)`,
      ],
      "write"
    );
  }

  // Migrate pre-approval schema (no `status` column, NOT NULL date) to the
  // nullable-date + status schema. Existing events count as already approved.
  const preApproval = await db.execute(
    "SELECT COUNT(*) AS n FROM pragma_table_info('events') WHERE name = 'status'"
  );
  if (Number(preApproval.rows[0].n) === 0) {
    await db.batch(
      [
        `CREATE TABLE events_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          date TEXT,
          start_time TEXT,
          end_time TEXT,
          notes TEXT,
          status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
          created_by INTEGER NOT NULL REFERENCES users(id),
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
        `INSERT INTO events_new (id, title, date, start_time, end_time, notes, status, created_by, created_at, updated_at)
         SELECT id, title, date, start_time, end_time, notes, 'approved', created_by, created_at, updated_at FROM events`,
        `DROP TABLE events`,
        `ALTER TABLE events_new RENAME TO events`,
        `CREATE INDEX IF NOT EXISTS idx_events_date ON events(date)`,
      ],
      "write"
    );
  }

  // Migrate pre-auth users table (only id/name/color) by adding account columns.
  const userCols = await db.execute("SELECT name FROM pragma_table_info('users')");
  const have = new Set(userCols.rows.map((r) => String(r.name)));
  const addCols: string[] = [];
  if (!have.has("email")) addCols.push("ALTER TABLE users ADD COLUMN email TEXT");
  if (!have.has("google_sub")) addCols.push("ALTER TABLE users ADD COLUMN google_sub TEXT");
  if (!have.has("picture")) addCols.push("ALTER TABLE users ADD COLUMN picture TEXT");
  if (!have.has("is_guest")) addCols.push("ALTER TABLE users ADD COLUMN is_guest INTEGER NOT NULL DEFAULT 0");
  if (!have.has("onboarded")) addCols.push("ALTER TABLE users ADD COLUMN onboarded INTEGER NOT NULL DEFAULT 0");
  if (addCols.length > 0) await db.batch(addCols, "write");
  await db.batch(
    [
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub) WHERE google_sub IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email) WHERE email IS NOT NULL`,
    ],
    "write"
  );

  const res = await db.execute("SELECT COUNT(*) AS n FROM users");
  if (Number(res.rows[0].n) === 0) {
    await db.batch(
      [
        { sql: "INSERT INTO users (id, name, color) VALUES (?, ?, ?)", args: [1, "Partner 1", "violet"] },
        { sql: "INSERT INTO users (id, name, color) VALUES (?, ?, ?)", args: [2, "Partner 2", "rose"] },
      ],
      "write"
    );
  }
}

export async function getDb(): Promise<Client> {
  if (!globalForDb.__db) {
    globalForDb.__db = createDb();
    globalForDb.__dbReady = init(globalForDb.__db);
  }
  await globalForDb.__dbReady;
  return globalForDb.__db;
}

/** Convert a libsql ResultSet into plain JSON-safe objects. */
export function rows(res: ResultSet): Record<string, unknown>[] {
  return res.rows.map((row) =>
    Object.fromEntries(
      res.columns.map((col, i) => {
        const v = row[i];
        return [col, typeof v === "bigint" ? Number(v) : v];
      })
    )
  );
}

export function firstRow(res: ResultSet): Record<string, unknown> | null {
  return rows(res)[0] ?? null;
}
