export type User = {
  id: number;
  name: string;
  color: string; // tailwind hue key: "violet" | "rose"
  picture?: string | null; // Google avatar URL
};

/** The signed-in user, as returned by /api/auth/me. */
export type Me = User & {
  email: string | null;
  is_guest: number; // sqlite boolean (0/1)
  onboarded: number; // 0 until the user has confirmed their name
};

/** Status of one half of a day. null = not set. */
export type HalfDayStatus = "free" | "busy" | null;

export type Availability = {
  id: number;
  user_id: number;
  date: string; // YYYY-MM-DD
  am: HalfDayStatus; // first half of the day
  pm: HalfDayStatus; // second half of the day
  note: string | null;
};

/** Partner approval state of an event. New events start pending. */
export type EventStatus = "pending" | "approved" | "declined";

export type CoupleEvent = {
  id: number;
  title: string;
  date: string | null; // YYYY-MM-DD; null = unscheduled idea (planning list)
  start_time: string | null; // HH:MM
  end_time: string | null; // HH:MM
  notes: string | null;
  status: EventStatus;
  created_by: number;
  created_at: string;
  updated_at: string;
  comment_count?: number; // included by GET /api/events
};

/** A message in an event's discussion thread. */
export type EventComment = {
  id: number;
  event_id: number;
  user_id: number;
  body: string;
  created_at: string; // UTC "YYYY-MM-DD HH:MM:SS"
};

/** Human label for a day's availability, e.g. "free first half". */
export function availabilityLabel(a: Pick<Availability, "am" | "pm">): string {
  if (a.am === "free" && a.pm === "free") return "free all day";
  if (a.am === "free") return "free first half";
  if (a.pm === "free") return "free second half";
  if (a.am === "busy" && a.pm === "busy") return "busy";
  if (a.am === "busy") return "busy first half";
  if (a.pm === "busy") return "busy second half";
  return "not set";
}
