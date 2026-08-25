"use client";

import type { CoupleEvent, User } from "@/lib/types";

/** Small pill describing an event's approval state. Approved events show nothing. */
export function StatusBadge({ event, users }: { event: CoupleEvent; users: User[] }) {
  if (event.status === "approved") return null;
  if (event.status === "declined") {
    return (
      <span className="shrink-0 whitespace-nowrap rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-medium text-rose-600">
        declined
      </span>
    );
  }
  const partner = users.find((u) => u.id !== event.created_by);
  return (
    <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700">
      waiting for {partner?.name ?? "partner"}
    </span>
  );
}

export type DecideStatus = "approved" | "declined" | "pending";

type ButtonsProps = {
  event: CoupleEvent;
  activeUserId: number;
  onDecide: (id: number, status: DecideStatus) => Promise<void>;
};

/**
 * Approve/decline toggle — rendered only for the partner (not the creator).
 * Clicking the other option switches the decision; clicking the current one
 * undoes it back to pending, so a mis-click is never final.
 */
export function ApprovalButtons({ event, activeUserId, onDecide }: ButtonsProps) {
  if (event.created_by === activeUserId) return null;

  const choice = (target: "approved" | "declined", label: string, activeCls: string) => {
    const isActive = event.status === target;
    return (
      <button
        onClick={() => onDecide(event.id, isActive ? "pending" : target)}
        title={isActive ? "Click again to undo" : undefined}
        className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
          isActive ? activeCls : "border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50"
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <>
      {choice(
        "approved",
        event.status === "approved" ? "✓ Approved" : "✓ Approve",
        "border-emerald-300 bg-emerald-50 text-emerald-700"
      )}
      {choice(
        "declined",
        event.status === "declined" ? "✕ Declined" : "✕ Decline",
        "border-rose-300 bg-rose-50 text-rose-700"
      )}
    </>
  );
}
