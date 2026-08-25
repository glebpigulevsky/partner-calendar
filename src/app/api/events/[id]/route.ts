import { NextRequest, NextResponse } from "next/server";
import { getDb, firstRow } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  if (!(await getSessionUser())) {
    return NextResponse.json({ error: "not signed in" }, { status: 401 });
  }
  const { id } = await params;
  const eventId = Number(id);
  if (!Number.isInteger(eventId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }
  const db = await getDb();
  const row = firstRow(
    await db.execute({ sql: "SELECT * FROM events WHERE id = ?", args: [eventId] })
  );
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(row);
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "not signed in" }, { status: 401 });

  const { id } = await params;
  const eventId = Number(id);
  if (!Number.isInteger(eventId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await req.json();
  const { title, date, start_time, end_time, notes, status } = body as {
    title?: string;
    date?: string | null; // null unschedules the event back to the ideas list
    start_time?: string | null;
    end_time?: string | null;
    notes?: string | null;
    status?: string; // approval decision, made by the signed-in user
  };

  if (title !== undefined && !title.trim()) {
    return NextResponse.json({ error: "title cannot be empty" }, { status: 400 });
  }
  if (date !== undefined && date !== null && !DATE_RE.test(date)) {
    return NextResponse.json({ error: "date must be YYYY-MM-DD" }, { status: 400 });
  }
  if ((start_time && !TIME_RE.test(start_time)) || (end_time && !TIME_RE.test(end_time))) {
    return NextResponse.json({ error: "times must be HH:MM" }, { status: 400 });
  }
  if (status !== undefined && !["pending", "approved", "declined"].includes(status)) {
    return NextResponse.json({ error: "invalid status" }, { status: 400 });
  }

  const db = await getDb();
  const existing = firstRow(
    await db.execute({ sql: "SELECT * FROM events WHERE id = ?", args: [eventId] })
  );
  if (!existing) return NextResponse.json({ error: "not found" }, { status: 404 });

  if (status !== undefined && status !== "pending") {
    // Only the partner (not the creator) can approve or decline an event.
    if (me.id === Number(existing.created_by)) {
      return NextResponse.json(
        { error: "you can't approve or decline your own event" },
        { status: 403 }
      );
    }
  }

  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  if (title !== undefined) { sets.push("title = ?"); values.push(title.trim()); }
  if (date !== undefined) { sets.push("date = ?"); values.push(date); }
  if (start_time !== undefined) { sets.push("start_time = ?"); values.push(start_time || null); }
  if (end_time !== undefined) { sets.push("end_time = ?"); values.push(end_time || null); }
  if (notes !== undefined) { sets.push("notes = ?"); values.push(notes?.trim() || null); }
  if (status !== undefined) { sets.push("status = ?"); values.push(status); }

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
  if (!(await getSessionUser())) {
    return NextResponse.json({ error: "not signed in" }, { status: 401 });
  }
  const { id } = await params;
  const eventId = Number(id);
  if (!Number.isInteger(eventId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }
  const db = await getDb();
  // sqlite foreign-key cascades aren't enforced by default, so clean up explicitly
  await db.execute({ sql: "DELETE FROM event_comments WHERE event_id = ?", args: [eventId] });
  const result = await db.execute({ sql: "DELETE FROM events WHERE id = ?", args: [eventId] });
  if (result.rowsAffected === 0) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
