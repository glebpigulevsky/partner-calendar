"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Availability, CoupleEvent, HalfDayStatus, Me, User } from "@/lib/types";
import { monthGridDays, monthLabel, ymd } from "@/lib/dates";
import { paletteFor } from "@/lib/colors";
import MonthGrid from "./MonthGrid";
import DayModal from "./DayModal";
import EventList from "./EventList";
import IdeasTab from "./IdeasTab";
import AuthScreen from "./AuthScreen";
import NameSetup from "./NameSetup";

export default function CalendarApp() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [me, setMe] = useState<Me | null | undefined>(undefined); // undefined = checking session
  const [users, setUsers] = useState<User[]>([]);
  const [availability, setAvailability] = useState<Availability[]>([]);
  const [events, setEvents] = useState<CoupleEvent[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [tab, setTab] = useState<"calendar" | "ideas">("calendar");
  const [loading, setLoading] = useState(true);

  const signedIn = Boolean(me?.onboarded);

  const gridDays = useMemo(() => monthGridDays(year, month), [year, month]);
  const gridStart = ymd(gridDays[0]);
  const gridEnd = ymd(gridDays[gridDays.length - 1]);

  const refreshAvailability = useCallback(async () => {
    const res = await fetch(`/api/availability?start=${gridStart}&end=${gridEnd}`);
    setAvailability(await res.json());
  }, [gridStart, gridEnd]);

  const refreshEvents = useCallback(async () => {
    const res = await fetch("/api/events");
    setEvents(await res.json());
  }, []);

  useEffect(() => {
    fetch("/api/auth/me").then(async (r) => setMe(r.ok ? await r.json() : null));
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    fetch("/api/users")
      .then((r) => r.json())
      .then(setUsers);
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    Promise.all([refreshAvailability(), refreshEvents()]).finally(() => setLoading(false));
  }, [signedIn, refreshAvailability, refreshEvents]);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setMe(null);
    setUsers([]);
    setAvailability([]);
    setEvents([]);
    setLoading(true);
  }

  async function renameUser(name: string) {
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) {
      const updated: User = await res.json();
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
      setMe((m) => (m ? { ...m, name: updated.name } : m));
    }
  }

  // The signature keeps userId for DayModal's sake; the API always writes the
  // signed-in user's availability.
  async function setDayAvailability(
    _userId: number,
    date: string,
    am: HalfDayStatus,
    pm: HalfDayStatus,
    note?: string | null
  ) {
    await fetch("/api/availability", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, am, pm, note: note ?? null }),
    });
    await refreshAvailability();
  }

  async function createEvent(input: {
    title: string;
    date: string | null;
    start_time: string | null;
    end_time: string | null;
    notes: string | null;
  }) {
    await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    await refreshEvents();
  }

  async function updateEvent(
    id: number,
    input: Partial<{
      title: string;
      date: string | null;
      start_time: string | null;
      end_time: string | null;
      notes: string | null;
    }>
  ) {
    await fetch(`/api/events/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    await refreshEvents();
  }

  async function decideEvent(id: number, status: "approved" | "declined" | "pending") {
    await fetch(`/api/events/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await refreshEvents();
  }

  async function deleteEvent(id: number) {
    await fetch(`/api/events/${id}`, { method: "DELETE" });
    await refreshEvents();
  }

  function shiftMonth(delta: number) {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }

  function goToday() {
    const d = new Date();
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }

  if (me === undefined) {
    return <div className="py-24 text-center text-zinc-400">Loading…</div>;
  }
  if (me === null) {
    return <AuthScreen onSignedIn={setMe} />;
  }
  if (!me.onboarded) {
    return <NameSetup me={me} onDone={setMe} />;
  }

  const activeUser: User = users.find((u) => u.id === me.id) ?? me;
  const myPal = paletteFor(activeUser.color);
  const scheduled = events.filter((e) => e.date !== null);
  const ideas = events.filter((e) => e.date === null);

  return (
    // min-w-0: the flex-col body would otherwise size this to its content's
    // min-content width, overflowing narrow screens instead of truncating
    <div className="mx-auto w-full min-w-0 max-w-5xl px-3 py-5 sm:px-4 sm:py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl">Our Calendar</h1>
          <p className="text-sm text-zinc-500">
            Mark when you&apos;re free, plan your dates together.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onDoubleClick={() => {
              const name = prompt("Rename to:", activeUser.name);
              if (name?.trim()) renameUser(name.trim());
            }}
            title="Double-click to rename"
            className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white py-1 pl-1 pr-4 shadow-sm"
          >
            {activeUser.picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeUser.picture}
                alt=""
                className="h-7 w-7 rounded-full"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-sm text-white ${myPal.dot}`}
              >
                {activeUser.name.charAt(0).toUpperCase()}
              </span>
            )}
            <span className={`text-sm font-medium ${myPal.text}`}>{activeUser.name}</span>
          </button>
          <button
            onClick={signOut}
            className="text-sm text-zinc-500 underline-offset-2 hover:underline"
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="mb-4 flex rounded-xl border border-zinc-200 bg-white p-1 shadow-sm">
        {(
          [
            ["calendar", "📅 Calendar"],
            ["ideas", `💡 Ideas${ideas.length ? ` (${ideas.length})` : ""}`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              tab === key ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "calendar" && (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-y-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => shiftMonth(-1)}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-zinc-600 shadow-sm hover:bg-zinc-50"
            aria-label="Previous month"
          >
            ‹
          </button>
          <button
            onClick={() => shiftMonth(1)}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-zinc-600 shadow-sm hover:bg-zinc-50"
            aria-label="Next month"
          >
            ›
          </button>
          <button
            onClick={goToday}
            className="ml-2 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm text-zinc-600 shadow-sm hover:bg-zinc-50"
          >
            Today
          </button>
        </div>
        <h2 className="text-lg font-semibold text-zinc-800">{monthLabel(year, month)}</h2>
        <div className="flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-zinc-500 sm:w-auto sm:justify-end">
          {users.map((u) => (
            <span key={u.id} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${paletteFor(u.color).dot}`} />
              {u.name} free
            </span>
          ))}
          <span className="text-zinc-400">bar halves = 1st / 2nd half of day</span>
        </div>
      </div>
      )}

      {loading ? (
        <div className="py-20 text-center text-zinc-400">Loading…</div>
      ) : tab === "calendar" ? (
        <>
          <MonthGrid
            days={gridDays}
            month={month}
            users={users}
            availability={availability}
            events={scheduled}
            onSelectDay={setSelectedDate}
          />

          <EventList
            events={scheduled}
            users={users}
            activeUserId={me.id}
            onUpdate={updateEvent}
            onDelete={deleteEvent}
            onDecide={decideEvent}
            onSelectDay={setSelectedDate}
          />
        </>
      ) : (
        <IdeasTab
          ideas={ideas}
          users={users}
          activeUserId={me.id}
          onCreate={createEvent}
          onUpdate={updateEvent}
          onDelete={deleteEvent}
          onDecide={decideEvent}
        />
      )}

      {selectedDate && activeUser && (
        <DayModal
          date={selectedDate}
          users={users}
          activeUser={activeUser}
          availability={availability.filter((a) => a.date === selectedDate)}
          events={events.filter((e) => e.date === selectedDate)}
          onClose={() => setSelectedDate(null)}
          onSetAvailability={setDayAvailability}
          onCreateEvent={createEvent}
          onUpdateEvent={updateEvent}
          onDeleteEvent={deleteEvent}
          onDecideEvent={decideEvent}
        />
      )}
    </div>
  );
}
