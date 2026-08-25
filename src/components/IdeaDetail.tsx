"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CoupleEvent, EventComment, Me, User } from "@/lib/types";
import { shortDate } from "@/lib/dates";
import { paletteFor } from "@/lib/colors";
import { ApprovalButtons, StatusBadge, type DecideStatus } from "./EventApproval";
import Linkified from "./Linkified";

const POLL_MS = 10_000;

function commentTime(createdAt: string): string {
  // sqlite datetime('now') is UTC; render in the viewer's local time
  const d = new Date(createdAt.replace(" ", "T") + "Z");
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export default function IdeaDetail({ eventId }: { eventId: number }) {
  const [me, setMe] = useState<Me | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [event, setEvent] = useState<CoupleEvent | null>(null);
  const [comments, setComments] = useState<EventComment[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const threadEndRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const refreshComments = useCallback(async () => {
    const res = await fetch(`/api/events/${eventId}/comments`);
    if (res.ok) setComments(await res.json());
  }, [eventId]);

  const refreshEvent = useCallback(async () => {
    const res = await fetch(`/api/events/${eventId}`);
    if (res.status === 404) {
      setState("missing");
      return;
    }
    if (res.ok) setEvent(await res.json());
  }, [eventId]);

  useEffect(() => {
    (async () => {
      const meRes = await fetch("/api/auth/me");
      if (!meRes.ok) {
        router.replace("/"); // not signed in — the home page shows the auth screen
        return;
      }
      setMe(await meRes.json());
      const usersRes = await fetch("/api/users");
      if (usersRes.ok) setUsers(await usersRes.json());
      await Promise.all([refreshEvent(), refreshComments()]);
      setState((s) => (s === "loading" ? "ready" : s));
    })();
  }, [refreshEvent, refreshComments, router]);

  useEffect(() => {
    if (state !== "ready") return;
    const timer = setInterval(refreshComments, POLL_MS);
    return () => clearInterval(timer);
  }, [state, refreshComments]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ block: "nearest" });
  }, [comments.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/events/${eventId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim() }),
      });
      if (res.ok) {
        setBody("");
        await refreshComments();
      }
    } finally {
      setSending(false);
    }
  }

  async function decide(id: number, status: DecideStatus) {
    await fetch(`/api/events/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await refreshEvent();
  }

  if (state === "loading" || (state === "ready" && (!me || !event))) {
    return <div className="py-24 text-center text-zinc-400">Loading…</div>;
  }
  if (state === "missing" || !event || !me) {
    return (
      <div className="py-24 text-center text-zinc-400">
        <p>This idea doesn&apos;t exist anymore.</p>
        <Link href="/" className="mt-2 inline-block text-violet-600 underline underline-offset-2">
          Back to calendar
        </Link>
      </div>
    );
  }

  const creator = users.find((u) => u.id === event.created_by);
  const creatorPal = paletteFor(creator?.color ?? "violet");

  return (
    <div className="mx-auto w-full min-w-0 max-w-lg px-3 py-5 sm:px-4 sm:py-8">
      <Link
        href="/"
        className="mb-4 inline-block text-sm text-zinc-500 underline-offset-2 hover:underline"
      >
        ← Back to calendar
      </Link>

      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="min-w-0 break-words text-lg font-semibold text-zinc-900">
            {event.title}
          </h1>
          <StatusBadge event={event} users={users} />
        </div>
        <div className="mt-1 text-sm text-zinc-500">
          {event.date ? shortDate(event.date) : "unscheduled idea"}
          {" · "}
          <span className={creatorPal.text}>by {creator?.name ?? "?"}</span>
        </div>
        {event.notes && (
          <div className="mt-2 break-words text-sm text-zinc-500">
            <Linkified text={event.notes} />
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-1">
          <ApprovalButtons event={event} activeUserId={me.id} onDecide={decide} />
        </div>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-sm font-semibold text-zinc-700">Discussion</h2>

        {comments.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-zinc-200 bg-white/60 py-6 text-center text-sm text-zinc-400">
            No messages yet — talk it through 💬
          </p>
        ) : (
          <ul className="space-y-2">
            {comments.map((c) => {
              const author = users.find((u) => u.id === c.user_id);
              const pal = paletteFor(author?.color ?? "violet");
              const mine = c.user_id === me.id;
              return (
                <li key={c.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl border px-3 py-2 ${
                      mine
                        ? "rounded-br-md border-violet-100 bg-violet-50"
                        : "rounded-bl-md border-zinc-200 bg-white"
                    }`}
                  >
                    <div className="mb-0.5 flex items-baseline gap-2 text-[11px]">
                      <span className={`font-medium ${pal.text}`}>
                        {mine ? "You" : author?.name ?? "?"}
                      </span>
                      <span className="text-zinc-400">{commentTime(c.created_at)}</span>
                    </div>
                    <div className="whitespace-pre-wrap break-words text-sm text-zinc-800">
                      <Linkified text={c.body} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div ref={threadEndRef} />

        <form onSubmit={send} className="mt-3 flex items-end gap-2">
          <textarea
            rows={2}
            className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-base text-zinc-800 outline-none focus:border-zinc-400 sm:text-sm"
            placeholder="Write a message…"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            maxLength={2000}
          />
          <button
            type="submit"
            disabled={sending || !body.trim()}
            className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-40"
          >
            {sending ? "…" : "Send"}
          </button>
        </form>
      </section>
    </div>
  );
}
