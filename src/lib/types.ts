export type User = {
  id: number;
  name: string;
  color: string; // tailwind hue key: "violet" | "rose"
};

export type AvailabilityStatus = "free" | "busy";

export type Availability = {
  id: number;
  user_id: number;
  date: string; // YYYY-MM-DD
  status: AvailabilityStatus;
  note: string | null;
};

export type CoupleEvent = {
  id: number;
  title: string;
  date: string; // YYYY-MM-DD
  start_time: string | null; // HH:MM
  end_time: string | null; // HH:MM
  notes: string | null;
  created_by: number;
  created_at: string;
  updated_at: string;
};
