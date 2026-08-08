import "server-only";

import { prisma } from "@/lib/db";
import type { Tone } from "@/components/ui";
import {
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_STATUS_TONE,
  type AppointmentStatus,
} from "@/lib/constants";

/** Statuses that still occupy a slot. Cancelled and no-show free it up. */
export const OCCUPYING_STATUSES = ["UPCOMING", "COMPLETED"] as const;

/**
 * Appointments at the same gallery whose [start, end) overlaps the given
 * window. Times are "HH:mm" strings so this is a plain range query.
 */
export function findOverlapping(params: {
  galleryId: string;
  date: string;
  startTime: string;
  endTime: string;
  excludeId?: string;
}) {
  return prisma.appointment.findMany({
    where: {
      galleryId: params.galleryId,
      date: params.date,
      status: { in: [...OCCUPYING_STATUSES] },
      startTime: { lt: params.endTime },
      endTime: { gt: params.startTime },
      ...(params.excludeId ? { id: { not: params.excludeId } } : {}),
    },
    include: { agent: { select: { id: true, name: true } } },
    orderBy: { startTime: "asc" },
  });
}

export function statusTone(status: string): Tone {
  return APPOINTMENT_STATUS_TONE[status as AppointmentStatus] ?? "gray";
}

export function statusLabel(status: string): string {
  return APPOINTMENT_STATUS_LABELS[status as AppointmentStatus] ?? status;
}

/**
 * Occupancy of a gallery's day, bucketed into 30-minute rows for the calendar.
 * Returns one row per half hour between the gallery's opening hours, plus any
 * appointment that falls outside them.
 */
export function buildDayGrid(
  openTime: string,
  closeTime: string,
  step = 30,
): { start: string; end: string }[] {
  const toMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const toTime = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

  const rows: { start: string; end: string }[] = [];
  for (let m = toMinutes(openTime); m < toMinutes(closeTime); m += step) {
    rows.push({ start: toTime(m), end: toTime(m + step) });
  }
  return rows;
}
