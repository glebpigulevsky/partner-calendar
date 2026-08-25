"use client";

import { useEffect, useState } from "react";
import type { Availability, CoupleEvent, HalfDayStatus, User } from "@/lib/types";
import { availabilityLabel } from "@/lib/types";
import { humanDate } from "@/lib/dates";
import { paletteFor } from "@/lib/colors";
import EventForm, { EventInput } from "./EventForm";
import { ApprovalButtons, StatusBadge, type DecideStatus } from "./EventApproval";
import Linkified from "./Linkified";

type Props = {
  date: string;
  users: User[];
  activeUser: User;
  availability: Availability[];
  events: CoupleEvent[];
  onClose: () => void;
  onSetAvailability: (
    userId: number,
    date: string,
    am: HalfDayStatus,
    pm: HalfDayStatus,
    note?: string | null
  ) => Promise<void>;
  onCreateEvent: (input: EventInput) => Promise<void>;
  onUpdateEvent: (id: number, input: EventInput) => Promise<void>;
  onDeleteEvent: (id: number) => Promise<void>;
  onDecideEvent: (id: number, status: DecideStatus) => Promise<void>;
};

export default function DayModal({
  date,
  users,
  activeUser,
  availability,
  events,
  onClose,
  onSetAvailability,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onDecideEvent,
}: Props) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const myAvail = availability.find((a) => a.user_id === activeUser.id);
  const [note, setNote] = useState(myAvail?.note ?? "");

  useEffect(() => {
    setNote(myAvail?.note ?? "");
  }, [myAvail?.note]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const statusBtn = (am: HalfDayStatus, pm: HalfDayStatus, label: string, activeCls: string) => {
    const isActive =
      am === null && pm === null
        ? false
        : (myAvail?.am ?? null) === am && (myAvail?.pm ?? null) === pm;
    return (
      <button
        onClick={() => onSetAvailability(activeUser.id, date, am, pm, note.trim() || null)}
        className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
          isActive
            ? activeCls
            : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between">
          <h3 className="text-lg font-semibold text-zinc-900">{humanDate(date)}</h3>
          <button
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-zinc-400 hover:bg-zinc-100"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* My availability */}
        <section className="mb-5 rounded-xl border border-zinc-100 bg-zinc-50/60 p-4">
          <div className="mb-2 text-sm font-medium text-zinc-700">
            <span className={paletteFor(activeUser.color).text}>{activeUser.name}</span> — my
            availability
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {statusBtn("free", "free", "✅ All day", "border-emerald-300 bg-emerald-50 text-emerald-700")}
            {statusBtn("free", "busy", "🌅 First half", "border-emerald-300 bg-emerald-50 text-emerald-700")}
            {statusBtn("busy", "free", "🌆 Second half", "border-emerald-300 bg-emerald-50 text-emerald-700")}
            {statusBtn("busy", "busy", "⛔ Busy", "border-amber-300 bg-amber-50 text-amber-700")}
            {myAvail && statusBtn(null, null, "Clear", "border-zinc-300 bg-zinc-100 text-zinc-600")}
          </div>
          <input
            className="mt-3 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-base outline-none focus:border-zinc-400 sm:text-sm"
            placeholder="Note (e.g. free after 6pm)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => {
              if (myAvail && (note.trim() || null) !== (myAvail.note ?? null)) {
                onSetAvailability(activeUser.id, date, myAvail.am, myAvail.pm, note.trim() || null);
              }
            }}
          />
        </section>

        {/* Partner's availability */}
        {users
          .filter((u) => u.id !== activeUser.id)
          .map((u) => {
            const a = availability.find((x) => x.user_id === u.id);
            const pal = paletteFor(u.color);
            return (
              <div key={u.id} className="mb-5 flex items-center gap-2 px-1 text-sm text-zinc-600">
                <span className={`h-2.5 w-2.5 rounded-full ${pal.dot}`} />
                <span className={`font-medium ${pal.text}`}>{u.name}</span>
                {a ? (
                  <span className="break-words">
                    is {availabilityLabel(a)}
                    {a.note && (
                      <>
                        {" — “"}
                        <Linkified text={a.note} />
                        {"”"}
                      </>
                    )}
                  </span>
                ) : (
                  <span className="text-zinc-400">hasn&apos;t answered yet</span>
                )}
              </div>
            );
          })}

        {/* Events */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-zinc-700">Plans this day</h4>
            {!adding && editingId === null && (
              <button
                onClick={() => setAdding(true)}
                className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700"
              >
                + Add event
              </button>
            )}
          </div>

          {adding && (
            <div className="mb-3 rounded-xl border border-zinc-100 p-3">
              <EventForm
                defaultDate={date}
                onSubmit={async (input) => {
                  await onCreateEvent(input);
                  setAdding(false);
                }}
                onCancel={() => setAdding(false)}
              />
            </div>
          )}

          {events.length === 0 && !adding && (
            <p className="py-3 text-sm text-zinc-400">Nothing planned yet.</p>
          )}

          <ul className="space-y-2">
            {events.map((e) => {
              const creator = users.find((u) => u.id === e.created_by);
              const pal = paletteFor(creator?.color ?? "violet");
              if (editingId === e.id) {
                return (
                  <li key={e.id} className="rounded-xl border border-zinc-100 p-3">
                    <EventForm
                      initial={e}
                      onSubmit={async (input) => {
                        await onUpdateEvent(e.id, input);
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
                  className={`flex flex-col gap-2 rounded-xl border border-zinc-100 p-3 sm:flex-row sm:items-start sm:justify-between ${
                    e.status === "declined" ? "opacity-60" : ""
                  }`}
                >
                  <div className="min-w-0 sm:flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-zinc-800">{e.title}</span>
                      <StatusBadge event={e} users={users} />
                    </div>
                    <div className="text-xs text-zinc-500">
                      {e.start_time ?? "all day"}
                      {e.end_time ? `–${e.end_time}` : ""}
                      {" · "}
                      <span className={pal.text}>by {creator?.name ?? "?"}</span>
                    </div>
                    {e.notes && (
                      <div className="mt-1 break-words text-xs text-zinc-500">
                        <Linkified text={e.notes} />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 sm:justify-end">
                    <ApprovalButtons
                      event={e}
                      activeUserId={activeUser.id}
                      onDecide={onDecideEvent}
                    />
                    <button
                      onClick={() => setEditingId(e.id)}
                      className="rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Delete “${e.title}”?`)) onDeleteEvent(e.id);
                      }}
                      className="rounded-lg px-2 py-1 text-xs text-rose-500 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
