import { NextRequest, NextResponse } from "next/server";
import { getDb, rows, firstRow } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  if (!(await getSessionUser())) {
    return NextResponse.json({ error: "not signed in" }, { status: 401 });
  }
  const db = await getDb();
  const res = await db.execute("SELECT id, name, color, picture FROM users ORDER BY id");
  return NextResponse.json(rows(res));
}

// PATCH /api/users  { name } — rename the signed-in user.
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
    sql: "UPDATE users SET name = ? WHERE id = ?",
    args: [name.trim(), me.id],
  });
  const user = firstRow(
    await db.execute({
      sql: "SELECT id, name, color, picture FROM users WHERE id = ?",
      args: [me.id],
    })
  );
  return NextResponse.json(user);
}
