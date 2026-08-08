/**
 * Live gallery status for the "who's at the gallery now" board.
 *
 * A gallery's state comes from the duty roster, with the duty agent's manual
 * check-in/check-out overriding the schedule when it exists — the schedule is
 * the plan, the check-in is what actually happened.
 *
 * Precedence, highest first:
 *   1. someone checked in and has not checked out      -> OPEN (confirmed)
 *   2. the shift covering now was already checked out  -> CLOSED (closed early)
 *   3. a shift covers now and has an agent assigned    -> OPEN (per schedule)
 *   4. a shift covers now but nobody claimed it        -> UNSTAFFED
 *   5. otherwise                                       -> CLOSED
 */
import type { Tone } from "@/components/ui";
import { formatTime, isWithin, nowTimeKL } from "@/lib/time";

export type DutyShiftLike = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  type: string;
  status: string;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  agent: { id: string; name: string; phone: string } | null;
};

export type GalleryState = "OPEN" | "CLOSED" | "UNSTAFFED";

export type GalleryStatus = {
  state: GalleryState;
  tone: Tone;
  label: string;
  /** Short sentence explaining why, shown under the badge. */
  detail: string;
  /** True when a duty agent physically confirmed the gallery is open. */
  confirmed: boolean;
  /** Agents responsible right now (or for the shift covering `now`). */
  onDutyNow: DutyShiftLike[];
  /** Everyone rostered today, in clock order. */
  allToday: DutyShiftLike[];
  /** The next shift starting later today, if the gallery is currently closed. */
  nextShift: DutyShiftLike | null;
};

export function computeGalleryStatus(
  shifts: DutyShiftLike[],
  now: string = nowTimeKL(),
): GalleryStatus {
  const active = shifts
    .filter((shift) => shift.status !== "CANCELLED")
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const covering = active.filter((shift) =>
    isWithin(now, shift.startTime, shift.endTime),
  );
  const nextShift = active.find((shift) => shift.startTime > now) ?? null;

  const base = { allToday: active, nextShift };

  // 1. Confirmed open — someone tapped "I've opened" and has not closed yet.
  const checkedIn = active.find(
    (shift) => shift.checkedInAt && !shift.checkedOutAt,
  );
  if (checkedIn) {
    return {
      ...base,
      state: "OPEN",
      tone: "green",
      label: "Open",
      confirmed: true,
      detail: `Opened at ${formatTime(checkedIn.checkedInAt!)} · closes ${formatTime(checkedIn.endTime)}`,
      onDutyNow: covering.length ? covering : [checkedIn],
    };
  }

  // 2. Closed early — the shift covering now has already been checked out of.
  const closedEarly = covering.find((shift) => shift.checkedOutAt);
  if (closedEarly) {
    return {
      ...base,
      state: "CLOSED",
      tone: "gray",
      label: "Closed",
      confirmed: true,
      detail: `Closed at ${formatTime(closedEarly.checkedOutAt!)}${
        nextShift ? ` · next duty ${formatTime(nextShift.startTime)}` : ""
      }`,
      onDutyNow: [],
    };
  }

  if (covering.length > 0) {
    const staffed = covering.filter((shift) => shift.agent);

    // 3. Open per the roster, but nobody has confirmed arrival yet.
    if (staffed.length > 0) {
      return {
        ...base,
        state: "OPEN",
        tone: "green",
        label: "Open",
        confirmed: false,
        detail: `On duty until ${formatTime(
          staffed.reduce(
            (latest, shift) => (shift.endTime > latest ? shift.endTime : latest),
            staffed[0].endTime,
          ),
        )} · not checked in yet`,
        onDutyNow: staffed,
      };
    }

    // 4. A shift exists right now but nobody claimed it.
    return {
      ...base,
      state: "UNSTAFFED",
      tone: "amber",
      label: "No one on duty",
      confirmed: false,
      detail: `Duty ${formatTime(covering[0].startTime)}–${formatTime(
        covering[0].endTime,
      )} is unclaimed`,
      onDutyNow: [],
    };
  }

  // 5. Closed: either before the first shift, after the last, or nothing today.
  if (active.length === 0) {
    return {
      ...base,
      state: "UNSTAFFED",
      tone: "amber",
      label: "No duty today",
      confirmed: false,
      detail: "Nobody is rostered at this gallery today",
      onDutyNow: [],
    };
  }

  return {
    ...base,
    state: "CLOSED",
    tone: "gray",
    label: "Closed",
    confirmed: false,
    detail: nextShift
      ? `Opens ${formatTime(nextShift.startTime)}${
          nextShift.agent ? ` · ${nextShift.agent.name}` : " · unclaimed"
        }`
      : "Duty finished for today",
    onDutyNow: [],
  };
}

export const SHIFT_TYPE_LABELS: Record<string, string> = {
  MORNING: "Morning",
  EVENING: "Evening",
  FULL_DAY: "Full day",
};

export function shiftTypeLabel(type: string): string {
  return SHIFT_TYPE_LABELS[type] ?? type;
}

/** Can this agent tap check-in / check-out on this shift right now? */
export function canCheckIn(
  shift: DutyShiftLike,
  agentId: string,
  today: string,
): boolean {
  return (
    shift.date === today &&
    shift.agent?.id === agentId &&
    shift.status === "ASSIGNED" &&
    !shift.checkedInAt
  );
}

export function canCheckOut(
  shift: DutyShiftLike,
  agentId: string,
  today: string,
): boolean {
  return (
    shift.date === today &&
    shift.agent?.id === agentId &&
    !!shift.checkedInAt &&
    !shift.checkedOutAt
  );
}
