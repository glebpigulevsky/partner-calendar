import { NextResponse } from "next/server";
import { endSession } from "@/lib/auth";

// POST /api/auth/logout — end the current session.
export async function POST() {
  await endSession();
  return NextResponse.json({ ok: true });
}
