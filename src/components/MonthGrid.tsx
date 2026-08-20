"use client";

import type { Availability, CoupleEvent, HalfDayStatus, User } from "@/lib/types";
import { availabilityLabel } from "@/lib/types";
import { WEEKDAYS, todayYmd, ymd } from "@/lib/dates";
import { paletteFor, type UserPalette } from "@/lib/colors";

function halfSegmentClass(status: HalfDayStatus, pal: UserPalette): string {
  if (status === "free") return pal.dot;
  if (status === "busy") return "bg-zinc-300";
  return "bg-zinc-100";
}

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
    if (!e.date) continue; // unscheduled ideas don't appear on the grid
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
          const bothFreeHalf = (half: "am" | "pm") =>
            users.length === 2 &&
            users.every((u) =>
              dayAvail.some((a) => a.user_id === u.id && a[half] === "free")
            );
          const bothFree = bothFreeHalf("am") || bothFreeHalf("pm");

          return (
            <button
              key={dateStr}
              onClick={() => onSelectDay(dateStr)}
              className={`min-h-16 min-w-0 overflow-hidden border-b border-r border-zinc-100 p-1 text-left align-top transition sm:min-h-24 sm:p-1.5 ${
                bothFree
                  ? "bg-emerald-50 hover:bg-emerald-100/70"
                  : inMonth
                    ? "bg-white hover:bg-zinc-50"
                    : "bg-zinc-50/60 hover:bg-zinc-50"
              }`}
            >
              <div className="mb-0.5 flex items-center justify-between sm:mb-1">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] sm:h-6 sm:w-6 sm:text-xs ${
                    isToday
                      ? "bg-zinc-900 font-semibold text-white"
                      : inMonth
                        ? "text-zinc-700"
                        : "text-zinc-400"
                  }`}
                >
                  {day.getDate()}
                </span>
              </div>
              {/* Per-partner availability bars: left segment = first half, right = second half */}
              <div className="mb-1 space-y-0.5">
                {users.map((u) => {
                  const a = dayAvail.find((x) => x.user_id === u.id);
                  if (!a) return null;
                  const pal = paletteFor(u.color);
                  return (
                    <div
                      key={u.id}
                      title={`${u.name}: ${availabilityLabel(a)}${a.note ? ` — ${a.note}` : ""}`}
                      className="flex h-1.5 gap-px overflow-hidden rounded-full"
                    >
                      <span className={`flex-1 ${halfSegmentClass(a.am, pal)}`} />
                      <span className={`flex-1 ${halfSegmentClass(a.pm, pal)}`} />
                    </div>
                  );
                })}
              </div>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 3).map((e) => {
                  const creator = users.find((u) => u.id === e.created_by);
                  const pal = paletteFor(creator?.color ?? "violet");
                  const statusCls =
                    e.status === "pending"
                      ? "opacity-60 italic"
                      : e.status === "declined"
                        ? "opacity-40 line-through"
                        : "";
                  return (
                    <div
                      key={e.id}
                      className={`truncate rounded px-1 py-0.5 text-[10px] leading-tight sm:text-[11px] ${pal.chip} ${statusCls}`}
                    >
                      {e.start_time && <span className="hidden sm:inline">{e.start_time} </span>}
                      {e.status === "pending" && "? "}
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
