"use client";

import { useState } from "react";
import type { Me } from "@/lib/types";

type Props = {
  me: Me;
  onDone: (me: Me) => void;
};

/** First-sign-in step: ask the user what name to show on the calendar. */
export default function NameSetup({ me, onDone }: Props) {
  const [name, setName] = useState(me.name.startsWith("Partner ") ? "" : me.name);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (res.ok) onDone(await res.json());
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm"
      >
        <div className="mb-2 text-3xl">👋</div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900">Almost there!</h1>
        <p className="mb-6 mt-1 text-sm text-zinc-500">
          What name should your partner see on the calendar?
        </p>
        <input
          autoFocus
          className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-center text-base text-zinc-800 outline-none focus:border-zinc-400"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
        />
        <button
          type="submit"
          disabled={saving || !name.trim()}
          className="mt-4 w-full rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:opacity-40"
        >
          {saving ? "Saving…" : "Let's go"}
        </button>
      </form>
    </div>
  );
}
