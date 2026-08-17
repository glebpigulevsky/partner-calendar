import { NextRequest, NextResponse } from "next/server";
import { getDb, rows, firstRow } from "@/lib/db";

export async function GET() {
  const db = await getDb();
  const res = await db.execute("SELECT * FROM users ORDER BY id");
  return NextResponse.json(rows(res));
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id, name } = body as { id?: number; name?: string };
  if (!id || typeof name !== "string" || !name.trim()) {
    return NextResponse.json({ error: "id and non-empty name required" }, { status: 400 });
  }
  const db = await getDb();
  const result = await db.execute({
    sql: "UPDATE users SET name = ? WHERE id = ?",
    args: [name.trim(), id],
  });
  if (result.rowsAffected === 0) {
    return NextResponse.json({ error: "user not found" }, { status: 404 });
  }
  const user = firstRow(await db.execute({ sql: "SELECT * FROM users WHERE id = ?", args: [id] }));
  return NextResponse.json(user);
}
