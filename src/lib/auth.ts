import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { getDb, firstRow, rows } from "./db";
import type { Me } from "./types";

export const SESSION_COOKIE = "session";
const SESSION_DAYS = 60;

/** The user attached to the request's session cookie, or null. */
export async function getSessionUser(): Promise<Me | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const row = firstRow(
    await db.execute({
      sql: `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
            WHERE s.token = ? AND s.expires_at > datetime('now')`,
      args: [token],
    })
  );
  return (row as Me | null) ?? null;
}

/** Create a DB session for the user and set the session cookie. */
export async function startSession(userId: number): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const db = await getDb();
  await db.execute({
    sql: "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)",
    args: [token, userId, expires.toISOString().replace("T", " ").slice(0, 19)],
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

/** Delete the current session (if any) and clear the cookie. */
export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.execute({ sql: "DELETE FROM sessions WHERE token = ?", args: [token] });
  }
  store.delete(SESSION_COOKIE);
}

type SignInIdentity = {
  google_sub?: string;
  email?: string | null;
  name?: string | null;
  picture?: string | null;
  is_guest: boolean;
};

/**
 * Resolve a sign-in to a user row: an existing account, else an unclaimed
 * partner slot (the seeded "Partner 1/2" rows, keeping their calendar data),
 * else a brand-new user. Returns the user id.
 */
export async function claimOrCreateUser(identity: SignInIdentity): Promise<number> {
  const db = await getDb();

  if (identity.google_sub) {
    const bySub = firstRow(
      await db.execute({
        sql: "SELECT id FROM users WHERE google_sub = ?",
        args: [identity.google_sub],
      })
    );
    if (bySub) return Number(bySub.id);
    if (identity.email) {
      const byEmail = firstRow(
        await db.execute({ sql: "SELECT id FROM users WHERE email = ?", args: [identity.email] })
      );
      if (byEmail) {
        await db.execute({
          sql: "UPDATE users SET google_sub = ?, picture = ? WHERE id = ?",
          args: [identity.google_sub, identity.picture ?? null, Number(byEmail.id)],
        });
        return Number(byEmail.id);
      }
    }
  }

  // Slots are unclaimed while they have no linked account and no chosen name.
  const slot = firstRow(
    await db.execute(
      "SELECT id FROM users WHERE google_sub IS NULL AND is_guest = 0 AND onboarded = 0 ORDER BY id LIMIT 1"
    )
  );
  if (slot) {
    await db.execute({
      sql: `UPDATE users SET email = ?, google_sub = ?, picture = ?, is_guest = ?, name = COALESCE(?, name)
            WHERE id = ?`,
      args: [
        identity.email ?? null,
        identity.google_sub ?? null,
        identity.picture ?? null,
        identity.is_guest ? 1 : 0,
        identity.name ?? null,
        Number(slot.id),
      ],
    });
    return Number(slot.id);
  }

  const existing = rows(await db.execute("SELECT color FROM users"));
  const color = existing.length % 2 === 0 ? "violet" : "rose";
  const result = await db.execute({
    sql: `INSERT INTO users (name, color, email, google_sub, picture, is_guest)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [
      identity.name ?? (identity.is_guest ? "Guest" : "Partner"),
      color,
      identity.email ?? null,
      identity.google_sub ?? null,
      identity.picture ?? null,
      identity.is_guest ? 1 : 0,
    ],
  });
  return Number(result.lastInsertRowid);
}
