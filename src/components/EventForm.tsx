"use client";

import { useState } from "react";
import type { CoupleEvent } from "@/lib/types";

export type EventInput = {
  title: string;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  notes: string | null;
};

type Props = {
  initial?: CoupleEvent;
  defaultDate?: string;
  /** When true, the date can be left empty — the event becomes an unscheduled idea. */
  dateOptional?: boolean;
  onSubmit: (input: EventInput) => Promise<void> | void;
  onCancel: () => void;
};

export default function EventForm({ initial, defaultDate, dateOptional, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [date, setDate] = useState(initial?.date ?? defaultDate ?? "");
  const [startTime, setStartTime] = useState(initial?.start_time ?? "");
  const [endTime, setEndTime] = useState(initial?.end_time ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || (!date && !dateOptional)) return;
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        date: date || null,
        start_time: startTime || null,
        end_time: endTime || null,
        notes: notes.trim() || null,
      });
    } finally {
      setSaving(false);
    }
  }

  const input =
    "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-base text-zinc-800 outline-none focus:border-zinc-400 sm:text-sm";

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input
        autoFocus
        className={input}
        placeholder="What are we doing? (e.g. Dinner at Luigi's)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <input
          type="date"
          className={`${input} col-span-2`}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required={!dateOptional}
          title={dateOptional ? "Date (optional — leave empty to keep it as an idea)" : "Date"}
        />
        <input
          type="time"
          className={input}
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
          title="Start time (optional)"
        />
        <input
          type="time"
          className={input}
          value={endTime}
          onChange={(e) => setEndTime(e.target.value)}
          title="End time (optional)"
        />
      </div>
      <textarea
        className={input}
        rows={2}
        placeholder="Notes (optional)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-3 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || !title.trim() || (!date && !dateOptional)}
          className="rounded-lg bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-40"
        >
          {saving ? "Saving…" : initial ? "Save changes" : "Add event"}
        </button>
      </div>
    </form>
  );
}
