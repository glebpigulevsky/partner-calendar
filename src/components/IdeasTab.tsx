"use client";

import { useState } from "react";
import Link from "next/link";
import type { CoupleEvent, User } from "@/lib/types";
import { paletteFor } from "@/lib/colors";
import EventForm, { EventInput } from "./EventForm";
import { ApprovalButtons, StatusBadge, type DecideStatus } from "./EventApproval";
import Linkified from "./Linkified";

type Props = {
  ideas: CoupleEvent[]; // events without a date
  users: User[];
  activeUserId: number;
  onCreate: (input: EventInput) => Promise<void>;
  onUpdate: (id: number, input: Partial<EventInput>) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onDecide: (id: number, status: DecideStatus) => Promise<void>;
};

export default function IdeasTab({
  ideas,
  users,
  activeUserId,
  onCreate,
  onUpdate,
  onDelete,
  onDecide,
}: Props) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [schedulingId, setSchedulingId] = useState<number | null>(null);

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-zinc-800">Ideas</h2>
          <p className="text-sm text-zinc-500">
            Things you&apos;d like to do together — pick a day for them later.
          </p>
        </div>
        {!adding && (
          <button
            onClick={() => setAdding(true)}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700"
          >
            + Add idea
          </button>
        )}
      </div>

      {adding && (
        <div className="mb-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
          <EventForm
            dateOptional
            onSubmit={async (input) => {
              await onCreate(input);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}

      {ideas.length === 0 && !adding ? (
        <p className="rounded-2xl border border-dashed border-zinc-200 bg-white/60 py-8 text-center text-sm text-zinc-400">
          No ideas yet — add something you&apos;d love to do together 💡
        </p>
      ) : (
        <ul className="space-y-2">
          {ideas.map((e) => {
            const creator = users.find((u) => u.id === e.created_by);
            const pal = paletteFor(creator?.color ?? "violet");
            if (editingId === e.id) {
              return (
                <li key={e.id} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
                  <EventForm
                    initial={e}
                    dateOptional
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
                className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm sm:p-4"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                  <div className="min-w-0 sm:flex-1">
                    <Link href={`/ideas/${e.id}`} className="block" title="Open discussion">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-zinc-800">{e.title}</span>
                        <StatusBadge event={e} users={users} />
                      </div>
                      <div className="text-sm text-zinc-500">
                        <span className={pal.text}>by {creator?.name ?? "?"}</span>
                        <span className="ml-2 text-zinc-400">
                          💬 {e.comment_count ?? 0}
                        </span>
                      </div>
                    </Link>
                    {e.notes && (
                      <div className="mt-0.5 break-words text-sm text-zinc-400">
                        <Linkified text={e.notes} />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1 sm:justify-end">
                    <ApprovalButtons event={e} activeUserId={activeUserId} onDecide={onDecide} />
                    <button
                      onClick={() => setSchedulingId(schedulingId === e.id ? null : e.id)}
                      className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-50"
                    >
                      📅 Schedule
                    </button>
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
                </div>
                {schedulingId === e.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
                    <label className="text-sm text-zinc-500" htmlFor={`schedule-${e.id}`}>
                      Pick a day:
                    </label>
                    <input
                      id={`schedule-${e.id}`}
                      type="date"
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm text-zinc-800 outline-none focus:border-zinc-400"
                      onChange={async (ev) => {
                        if (!ev.target.value) return;
                        await onUpdate(e.id, { date: ev.target.value });
                        setSchedulingId(null);
                      }}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
