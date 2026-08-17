import { NextRequest, NextResponse } from "next/server";
import { getDb, firstRow } from "@/lib/db";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const eventId = Number(id);
  if (!Number.isInteger(eventId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await req.json();
  const { title, date, start_time, end_time, notes } = body as {
    title?: string;
    date?: string;
    start_time?: string | null;
    end_time?: string | null;
    notes?: string | null;
  };

  if (title !== undefined && !title.trim()) {
    return NextResponse.json({ error: "title cannot be empty" }, { status: 400 });
  }
  if (date !== undefined && !DATE_RE.test(date)) {
    return NextResponse.json({ error: "date must be YYYY-MM-DD" }, { status: 400 });
  }
  if ((start_time && !TIME_RE.test(start_time)) || (end_time && !TIME_RE.test(end_time))) {
    return NextResponse.json({ error: "times must be HH:MM" }, { status: 400 });
  }

  const db = await getDb();
  const existing = firstRow(
    await db.execute({ sql: "SELECT * FROM events WHERE id = ?", args: [eventId] })
  );
  if (!existing) return NextResponse.json({ error: "not found" }, { status: 404 });

  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  if (title !== undefined) { sets.push("title = ?"); values.push(title.trim()); }
  if (date !== undefined) { sets.push("date = ?"); values.push(date); }
  if (start_time !== undefined) { sets.push("start_time = ?"); values.push(start_time || null); }
  if (end_time !== undefined) { sets.push("end_time = ?"); values.push(end_time || null); }
  if (notes !== undefined) { sets.push("notes = ?"); values.push(notes?.trim() || null); }

  if (sets.length > 0) {
    sets.push("updated_at = datetime('now')");
    await db.execute({
      sql: `UPDATE events SET ${sets.join(", ")} WHERE id = ?`,
      args: [...values, eventId],
    });
  }

  const updated = firstRow(
    await db.execute({ sql: "SELECT * FROM events WHERE id = ?", args: [eventId] })
  );
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const eventId = Number(id);
  if (!Number.isInteger(eventId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }
  const db = await getDb();
  const result = await db.execute({ sql: "DELETE FROM events WHERE id = ?", args: [eventId] });
  if (result.rowsAffected === 0) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
