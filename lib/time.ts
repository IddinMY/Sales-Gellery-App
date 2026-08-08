/**
 * Date/time helpers.
 *
 * The whole app runs on Malaysia local time. Dates are "YYYY-MM-DD" strings and
 * times are "HH:mm" strings, so comparisons are plain string comparisons and
 * nothing shifts across midnight when the server happens to run in UTC.
 *
 * The only place a real Date is involved is reading the current instant, which
 * is projected into Asia/Kuala_Lumpur via Intl.
 */

export const TIME_ZONE = "Asia/Kuala_Lumpur";

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Today in Malaysia, as "YYYY-MM-DD". */
export function todayKL(now: Date = new Date()): string {
  return dateFormatter.format(now);
}

/** Current wall-clock time in Malaysia, as "HH:mm". */
export function nowTimeKL(now: Date = new Date()): string {
  // en-GB with hour12:false can render midnight as "24:00" in some runtimes.
  return timeFormatter.format(now).replace(/^24:/, "00:");
}

/** "YYYY-MM-DD" -> minutes-free Date at UTC midnight, safe for date maths. */
function parseISODate(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = parseISODate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return toISODate(d);
}

/** Inclusive list of dates from `start` to `end`, capped for safety. */
export function dateRange(start: string, end: string, max = 120): string[] {
  const out: string[] = [];
  let cursor = start;
  while (cursor <= end && out.length < max) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return out;
}

/** Monday-first start of the week containing `date`. */
export function startOfWeek(date: string): string {
  const d = parseISODate(date);
  const dow = (d.getUTCDay() + 6) % 7; // Mon = 0
  return addDays(date, -dow);
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, minutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function addMinutes(time: string, minutes: number): string {
  return minutesToTime(timeToMinutes(time) + minutes);
}

/** Half-open overlap: [aStart, aEnd) vs [bStart, bEnd). Touching is not overlap. */
export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Is `time` inside [start, end)? */
export function isWithin(time: string, start: string, end: string): boolean {
  return time >= start && time < end;
}

// ---------------------------------------------------------------- formatting

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** "2026-08-12" -> "Wed, 12 Aug" */
export function formatDate(date: string): string {
  const d = parseISODate(date);
  return `${DAY_NAMES[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]}`;
}

/** "2026-08-12" -> "Wed, 12 Aug 2026" */
export function formatDateLong(date: string): string {
  return `${formatDate(date)} ${parseISODate(date).getUTCFullYear()}`;
}

export function dayName(date: string): string {
  return DAY_NAMES[parseISODate(date).getUTCDay()];
}

export function dayNumber(date: string): string {
  return String(parseISODate(date).getUTCDate());
}

export function isWeekend(date: string): boolean {
  const dow = parseISODate(date).getUTCDay();
  return dow === 0 || dow === 6;
}

/** "Today" / "Tomorrow" / "Wed, 12 Aug" */
export function relativeDate(date: string, today = todayKL()): string {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  if (date === addDays(today, -1)) return "Yesterday";
  return formatDate(date);
}

/** "14:30" -> "2:30pm" */
export function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")}${suffix}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}
