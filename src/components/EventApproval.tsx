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

type ButtonsProps = {
  event: CoupleEvent;
  activeUserId: number;
  onDecide: (id: number, status: "approved" | "declined") => Promise<void>;
};

/** Approve/decline buttons — rendered only for the partner of a pending event. */
export function ApprovalButtons({ event, activeUserId, onDecide }: ButtonsProps) {
  if (event.status !== "pending" || event.created_by === activeUserId) return null;
  return (
    <>
      <button
        onClick={() => onDecide(event.id, "approved")}
        className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
      >
        ✓ Approve
      </button>
      <button
        onClick={() => onDecide(event.id, "declined")}
        className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-500 hover:bg-zinc-50"
      >
        ✕ Decline
      </button>
    </>
  );
}
