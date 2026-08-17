import { NextRequest, NextResponse } from "next/server";
import { getDb, rows, firstRow } from "@/lib/db";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/availability?start=YYYY-MM-DD&end=YYYY-MM-DD
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const start = searchParams.get("start");
  const end = searchParams.get("end");
  if (!start || !end || !DATE_RE.test(start) || !DATE_RE.test(end)) {
    return NextResponse.json({ error: "start and end (YYYY-MM-DD) required" }, { status: 400 });
  }
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT * FROM availability WHERE date >= ? AND date <= ?",
    args: [start, end],
  });
  return NextResponse.json(rows(res));
}

// PUT /api/availability  { user_id, date, status: 'free' | 'busy' | null, note? }
// status null clears the entry for that user+date.
export async function PUT(req: NextRequest) {
  const body = await req.json();
  const { user_id, date, status, note } = body as {
    user_id?: number;
    date?: string;
    status?: "free" | "busy" | null;
    note?: string | null;
  };

  if (!user_id || !date || !DATE_RE.test(date)) {
    return NextResponse.json({ error: "user_id and date (YYYY-MM-DD) required" }, { status: 400 });
  }
  if (status !== "free" && status !== "busy" && status !== null) {
    return NextResponse.json({ error: "status must be 'free', 'busy' or null" }, { status: 400 });
  }

  const db = await getDb();
  if (status === null) {
    await db.execute({
      sql: "DELETE FROM availability WHERE user_id = ? AND date = ?",
      args: [user_id, date],
    });
    return NextResponse.json({ ok: true, cleared: true });
  }

  await db.execute({
    sql: `INSERT INTO availability (user_id, date, status, note, updated_at)
          VALUES (?, ?, ?, ?, datetime('now'))
          ON CONFLICT (user_id, date)
          DO UPDATE SET status = excluded.status, note = excluded.note, updated_at = datetime('now')`,
    args: [user_id, date, status, note ?? null],
  });

  const row = firstRow(
    await db.execute({
      sql: "SELECT * FROM availability WHERE user_id = ? AND date = ?",
      args: [user_id, date],
    })
  );
  return NextResponse.json(row);
}
