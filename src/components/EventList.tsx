"use client";

import { useState } from "react";
import type { CoupleEvent, User } from "@/lib/types";
import { shortDate, todayYmd } from "@/lib/dates";
import { paletteFor } from "@/lib/colors";
import EventForm, { EventInput } from "./EventForm";
import { ApprovalButtons, StatusBadge, type DecideStatus } from "./EventApproval";
import Linkified from "./Linkified";

type Props = {
  events: CoupleEvent[]; // scheduled events only (date set)
  users: User[];
  activeUserId: number;
  onUpdate: (id: number, input: EventInput) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onDecide: (id: number, status: DecideStatus) => Promise<void>;
  onSelectDay: (date: string) => void;
};

export default function EventList({
  events,
  users,
  activeUserId,
  onUpdate,
  onDelete,
  onDecide,
  onSelectDay,
}: Props) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showPast, setShowPast] = useState(false);
  const today = todayYmd();

  const upcoming = events.filter((e) => e.date && e.date >= today);
  const past = events.filter((e) => e.date && e.date < today).reverse();
  const shown = showPast ? past : upcoming;

  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-zinc-800">
          {showPast ? "Past events" : "Upcoming events"}
        </h2>
        <button
          onClick={() => setShowPast((v) => !v)}
          className="text-sm text-zinc-500 underline-offset-2 hover:underline"
        >
          {showPast ? "Show upcoming" : `Show past (${past.length})`}
        </button>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-200 bg-white/60 py-8 text-center text-sm text-zinc-400">
          {showPast ? "No past events." : "Nothing planned yet — click a day to add something 💡"}
        </p>
      ) : (
        <ul className="space-y-2">
          {shown.map((e) => {
            const creator = users.find((u) => u.id === e.created_by);
            const pal = paletteFor(creator?.color ?? "violet");
            if (editingId === e.id) {
              return (
                <li key={e.id} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
                  <EventForm
                    initial={e}
                    onSubmit={async (input) => {
                      await onUpdate(e.id, input);
                      setEditingId(null);
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              );
            }
            return (
              <li
                key={e.id}
                className={`flex flex-col gap-2 rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-4 ${
                  e.status === "declined" ? "opacity-60" : ""
                }`}
              >
                <div className="min-w-0 sm:flex-1">
                  <button
                    onClick={() => e.date && onSelectDay(e.date)}
                    className="block w-full text-left"
                    title="Open this day"
                  >
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium text-zinc-800">{e.title}</span>
                      <StatusBadge event={e} users={users} />
                    </div>
                    <div className="text-sm text-zinc-500">
                      {e.date ? shortDate(e.date) : "unscheduled"}
                      {e.start_time ? ` · ${e.start_time}` : ""}
                      {e.end_time ? `–${e.end_time}` : ""}
                      {" · "}
                      <span className={pal.text}>by {creator?.name ?? "?"}</span>
                    </div>
                  </button>
                  {e.notes && (
                    <div className="mt-0.5 break-words text-sm text-zinc-400">
                      <Linkified text={e.notes} />
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1 sm:justify-end">
                  <ApprovalButtons event={e} activeUserId={activeUserId} onDecide={onDecide} />
                  <button
                    onClick={() => setEditingId(e.id)}
                    className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-50"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Delete “${e.title}”?`)) onDelete(e.id);
                    }}
                    className="rounded-lg border border-rose-200 px-3 py-1.5 text-sm text-rose-600 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
