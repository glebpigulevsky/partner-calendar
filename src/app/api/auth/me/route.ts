import { NextRequest, NextResponse } from "next/server";
import { getDb, firstRow } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

// GET /api/auth/me — the signed-in user, or 401.
export async function GET() {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  return NextResponse.json(me);
}

// PATCH /api/auth/me  { name } — finish onboarding by choosing a display name.
export async function PATCH(req: NextRequest) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "not signed in" }, { status: 401 });

  const body = await req.json();
  const { name } = body as { name?: string };
  if (typeof name !== "string" || !name.trim()) {
    return NextResponse.json({ error: "non-empty name required" }, { status: 400 });
  }

  const db = await getDb();
  await db.execute({
    sql: "UPDATE users SET name = ?, onboarded = 1 WHERE id = ?",
    args: [name.trim(), me.id],
  });
  const updated = firstRow(
    await db.execute({ sql: "SELECT * FROM users WHERE id = ?", args: [me.id] })
  );
  return NextResponse.json(updated);
}
