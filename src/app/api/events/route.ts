import { NextRequest, NextResponse } from "next/server";
import { getDb, rows, firstRow } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

// GET /api/events?start=&end=  (both optional; defaults to everything)
export async function GET(req: NextRequest) {
  if (!(await getSessionUser())) {
    return NextResponse.json({ error: "not signed in" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const start = searchParams.get("start");
  const end = searchParams.get("end");
  const db = await getDb();

  const select = `SELECT events.*,
      (SELECT COUNT(*) FROM event_comments ec WHERE ec.event_id = events.id) AS comment_count
    FROM events`;
  const res =
    start && end
      ? await db.execute({
          sql: `${select} WHERE date >= ? AND date <= ? ORDER BY date, start_time IS NULL, start_time`,
          args: [start, end],
        })
      : await db.execute(`${select} ORDER BY date, start_time IS NULL, start_time`);
  return NextResponse.json(rows(res));
}

// POST /api/events  { title, date?, start_time?, end_time?, notes? }
// date is optional: without one the event is an unscheduled idea (planning list).
// The creator is the signed-in user.
export async function POST(req: NextRequest) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "not signed in" }, { status: 401 });

  const body = await req.json();
  const { title, date, start_time, end_time, notes } = body as {
    title?: string;
    date?: string | null;
    start_time?: string | null;
    end_time?: string | null;
    notes?: string | null;
  };

  if (!title?.trim()) {
    return NextResponse.json({ error: "title required" }, { status: 400 });
  }
  if (date && !DATE_RE.test(date)) {
    return NextResponse.json({ error: "date must be YYYY-MM-DD" }, { status: 400 });
  }
  if ((start_time && !TIME_RE.test(start_time)) || (end_time && !TIME_RE.test(end_time))) {
    return NextResponse.json({ error: "times must be HH:MM" }, { status: 400 });
  }

  const db = await getDb();
  const result = await db.execute({
    sql: `INSERT INTO events (title, date, start_time, end_time, notes, status, created_by)
          VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
    args: [
      title.trim(),
      date || null,
      start_time || null,
      end_time || null,
      notes?.trim() || null,
      me.id,
    ],
  });

  const row = firstRow(
    await db.execute({
      sql: "SELECT * FROM events WHERE id = ?",
      args: [Number(result.lastInsertRowid)],
    })
  );
  return NextResponse.json(row, { status: 201 });
}
