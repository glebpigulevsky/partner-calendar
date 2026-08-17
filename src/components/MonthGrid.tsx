"use client";

import type { Availability, CoupleEvent, User } from "@/lib/types";
import { WEEKDAYS, todayYmd, ymd } from "@/lib/dates";
import { paletteFor } from "@/lib/colors";

type Props = {
  days: Date[];
  month: number;
  users: User[];
  availability: Availability[];
  events: CoupleEvent[];
  onSelectDay: (date: string) => void;
};

export default function MonthGrid({ days, month, users, availability, events, onSelectDay }: Props) {
  const today = todayYmd();
  const availByDate = new Map<string, Availability[]>();
  for (const a of availability) {
    const list = availByDate.get(a.date) ?? [];
    list.push(a);
    availByDate.set(a.date, list);
  }
  const eventsByDate = new Map<string, CoupleEvent[]>();
  for (const e of events) {
    const list = eventsByDate.get(e.date) ?? [];
    list.push(e);
    eventsByDate.set(e.date, list);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="grid grid-cols-7 border-b border-zinc-100 bg-zinc-50 text-center text-xs font-medium text-zinc-500">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const dateStr = ymd(day);
          const inMonth = day.getMonth() === month;
          const isToday = dateStr === today;
          const dayAvail = availByDate.get(dateStr) ?? [];
          const dayEvents = eventsByDate.get(dateStr) ?? [];
          const bothFree =
            users.length === 2 &&
            users.every((u) => dayAvail.some((a) => a.user_id === u.id && a.status === "free"));

          return (
            <button
              key={dateStr}
              onClick={() => onSelectDay(dateStr)}
              className={`min-h-24 border-b border-r border-zinc-100 p-1.5 text-left align-top transition ${
                bothFree
                  ? "bg-emerald-50 hover:bg-emerald-100/70"
                  : inMonth
                    ? "bg-white hover:bg-zinc-50"
                    : "bg-zinc-50/60 hover:bg-zinc-50"
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                    isToday
                      ? "bg-zinc-900 font-semibold text-white"
                      : inMonth
                        ? "text-zinc-700"
                        : "text-zinc-400"
                  }`}
                >
                  {day.getDate()}
                </span>
                <span className="flex gap-1">
                  {users.map((u) => {
                    const a = dayAvail.find((x) => x.user_id === u.id);
                    if (!a) return null;
                    const pal = paletteFor(u.color);
                    return (
                      <span
                        key={u.id}
                        title={`${u.name}: ${a.status}${a.note ? ` — ${a.note}` : ""}`}
                        className={`h-2.5 w-2.5 rounded-full ${
                          a.status === "free" ? pal.dot : `${pal.dotBusy} ring-1 ring-inset ring-zinc-300`
                        }`}
                      />
                    );
                  })}
                </span>
              </div>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 3).map((e) => {
                  const creator = users.find((u) => u.id === e.created_by);
                  const pal = paletteFor(creator?.color ?? "violet");
                  return (
                    <div
                      key={e.id}
                      className={`truncate rounded px-1 py-0.5 text-[11px] leading-tight ${pal.chip}`}
                    >
                      {e.start_time ? `${e.start_time} ` : ""}
                      {e.title}
                    </div>
                  );
                })}
                {dayEvents.length > 3 && (
                  <div className="px-1 text-[10px] text-zinc-400">+{dayEvents.length - 3} more</div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
