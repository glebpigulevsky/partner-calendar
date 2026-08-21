import { NextResponse } from "next/server";
import { getDb, firstRow } from "@/lib/db";
import { claimOrCreateUser, startSession } from "@/lib/auth";

// POST /api/auth/guest — sign in without a Google account.
export async function POST() {
  const userId = await claimOrCreateUser({ is_guest: true });
  await startSession(userId);
  const db = await getDb();
  const me = firstRow(
    await db.execute({ sql: "SELECT * FROM users WHERE id = ?", args: [userId] })
  );
  return NextResponse.json(me, { status: 201 });
}
