import { NextRequest, NextResponse } from "next/server";
import { getDb, rows, firstRow } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };

// GET /api/events/[id]/comments — the event's discussion thread, oldest first.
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
  const res = await db.execute({
    sql: "SELECT * FROM event_comments WHERE event_id = ? ORDER BY id",
    args: [eventId],
  });
  return NextResponse.json(rows(res));
}

// POST /api/events/[id]/comments  { body } — add a message as the signed-in user.
export async function POST(req: NextRequest, { params }: Params) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "not signed in" }, { status: 401 });

  const { id } = await params;
  const eventId = Number(id);
  if (!Number.isInteger(eventId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const { body } = (await req.json()) as { body?: string };
  if (typeof body !== "string" || !body.trim()) {
    return NextResponse.json({ error: "non-empty body required" }, { status: 400 });
  }
  if (body.length > 2000) {
    return NextResponse.json({ error: "message too long (max 2000 chars)" }, { status: 400 });
  }

  const db = await getDb();
  const event = firstRow(
    await db.execute({ sql: "SELECT id FROM events WHERE id = ?", args: [eventId] })
  );
  if (!event) return NextResponse.json({ error: "event not found" }, { status: 404 });

  const result = await db.execute({
    sql: "INSERT INTO event_comments (event_id, user_id, body) VALUES (?, ?, ?)",
    args: [eventId, me.id, body.trim()],
  });
  const row = firstRow(
    await db.execute({
      sql: "SELECT * FROM event_comments WHERE id = ?",
      args: [Number(result.lastInsertRowid)],
    })
  );
  return NextResponse.json(row, { status: 201 });
}
