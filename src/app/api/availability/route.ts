import { NextRequest, NextResponse } from "next/server";
import { getDb, rows, firstRow } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/availability?start=YYYY-MM-DD&end=YYYY-MM-DD
export async function GET(req: NextRequest) {
  if (!(await getSessionUser())) {
    return NextResponse.json({ error: "not signed in" }, { status: 401 });
  }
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

// PUT /api/availability  { date, am, pm, note? } — sets the signed-in user's availability.
// am/pm: 'free' | 'busy' | null (null = unset). Both null clears the entry.
export async function PUT(req: NextRequest) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "not signed in" }, { status: 401 });

  const body = await req.json();
  const { date, am, pm, note } = body as {
    date?: string;
    am?: "free" | "busy" | null;
    pm?: "free" | "busy" | null;
    note?: string | null;
  };
  const user_id = me.id;

  if (!date || !DATE_RE.test(date)) {
    return NextResponse.json({ error: "date (YYYY-MM-DD) required" }, { status: 400 });
  }
  const valid = (v: unknown) => v === "free" || v === "busy" || v === null || v === undefined;
  if (!valid(am) || !valid(pm)) {
    return NextResponse.json({ error: "am and pm must be 'free', 'busy' or null" }, { status: 400 });
  }

  const db = await getDb();
  if (!am && !pm) {
    await db.execute({
      sql: "DELETE FROM availability WHERE user_id = ? AND date = ?",
      args: [user_id, date],
    });
    return NextResponse.json({ ok: true, cleared: true });
  }

  await db.execute({
    sql: `INSERT INTO availability (user_id, date, am, pm, note, updated_at)
          VALUES (?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT (user_id, date)
          DO UPDATE SET am = excluded.am, pm = excluded.pm, note = excluded.note, updated_at = datetime('now')`,
    args: [user_id, date, am ?? null, pm ?? null, note ?? null],
  });

  const row = firstRow(
    await db.execute({
      sql: "SELECT * FROM availability WHERE user_id = ? AND date = ?",
      args: [user_id, date],
    })
  );
  return NextResponse.json(row);
}
