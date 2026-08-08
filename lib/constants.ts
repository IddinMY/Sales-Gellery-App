// SQLite has no enums, so these are the canonical value sets for the String
// status columns in prisma/schema.prisma. Keep them in sync with the schema.

export const ROLES = ["ADMIN", "AGENT"] as const;
export type Role = (typeof ROLES)[number];

export const APPOINTMENT_STATUSES = [
  "UPCOMING",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const SHIFT_TYPES = ["MORNING", "EVENING", "FULL_DAY"] as const;
export type ShiftType = (typeof SHIFT_TYPES)[number];

export const SHIFT_STATUSES = ["OPEN", "ASSIGNED", "CANCELLED"] as const;
export type ShiftStatus = (typeof SHIFT_STATUSES)[number];

export const SWAP_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "DECLINED",
  "CANCELLED",
] as const;
export type SwapStatus = (typeof SWAP_STATUSES)[number];

/** Default clock windows for each shift type, used when creating a roster. */
export const SHIFT_PRESETS: Record<
  ShiftType,
  { label: string; startTime: string; endTime: string }
> = {
  MORNING: { label: "Morning", startTime: "09:30", endTime: "14:00" },
  EVENING: { label: "Evening", startTime: "14:00", endTime: "18:30" },
  FULL_DAY: { label: "Full day", startTime: "09:30", endTime: "18:30" },
};

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  UPCOMING: "Upcoming",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No-show",
};

/**
 * Colour language used across the app:
 *   green  = on duty / gallery open
 *   gray   = closed / finished
 *   blue   = appointment
 *   orange = event
 *   red    = cancelled / no-show
 *   amber  = needs attention (unassigned duty, pending swap)
 */
export const APPOINTMENT_STATUS_TONE: Record<
  AppointmentStatus,
  "blue" | "green" | "gray" | "red"
> = {
  UPCOMING: "blue",
  COMPLETED: "green",
  CANCELLED: "gray",
  NO_SHOW: "red",
};

/** Appointment durations offered in the booking form, in minutes. */
export const DURATION_OPTIONS = [30, 45, 60, 90, 120, 180] as const;
