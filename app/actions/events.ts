"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { dateRange } from "@/lib/time";

export type ActionState = { error?: string } | null;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function revalidateEvents(eventId?: string): void {
  revalidatePath("/events");
  if (eventId) revalidatePath(`/events/${eventId}`);
  revalidatePath("/board");
  revalidatePath("/");
}

/**
 * Sign-up is capacity-checked inside a transaction, and the
 * @@unique([slotId, agentId]) index is the backstop against a double tap
 * racing past the check.
 */
export async function signUpForSlot(formData: FormData): Promise<void> {
  const user = await requireUser();
  const slotId = String(formData.get("slotId") ?? "");

  const slot = await prisma.eventSlot.findUnique({
    where: { id: slotId },
    select: { id: true, eventId: true, date: true },
  });
  if (!slot) return;

  try {
    await prisma.$transaction(async (tx) => {
      const current = await tx.eventSlot.findUnique({
        where: { id: slotId },
        select: { capacity: true, _count: { select: { signups: true } } },
      });
      if (!current || current._count.signups >= current.capacity) {
        throw new Error("FULL");
      }
      await tx.eventSignup.create({ data: { slotId, agentId: user.id } });
    });
  } catch {
    // Slot filled up, or the agent is already signed up. Either way the page
    // re-renders with the true state below.
    redirect(`/events/${slot.eventId}?error=full`);
  }

  revalidateEvents(slot.eventId);
}

export async function leaveSlot(formData: FormData): Promise<void> {
  const user = await requireUser();
  const slotId = String(formData.get("slotId") ?? "");

  const slot = await prisma.eventSlot.findUnique({
    where: { id: slotId },
    select: { eventId: true },
  });

  await prisma.eventSignup.deleteMany({ where: { slotId, agentId: user.id } });

  revalidateEvents(slot?.eventId);
}

/** Admin: remove another agent from a slot. */
export async function removeSignup(formData: FormData): Promise<void> {
  await requireAdmin();
  const signupId = String(formData.get("signupId") ?? "");

  const signup = await prisma.eventSignup.findUnique({
    where: { id: signupId },
    select: { slot: { select: { eventId: true } } },
  });
  if (!signup) return;

  await prisma.eventSignup.delete({ where: { id: signupId } });
  revalidateEvents(signup.slot.eventId);
}

// -------------------------------------------------------------- admin: events

export async function createEvent(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const startDate = String(formData.get("startDate") ?? "");
  const endDate = String(formData.get("endDate") ?? "");

  const starts = formData.getAll("slotStart").map(String);
  const ends = formData.getAll("slotEnd").map(String);
  const capacities = formData.getAll("slotCapacity").map(String);

  if (!name) return { error: "Give the event a name." };
  if (!location) return { error: "Where is it? e.g. Mid Valley Megamall." };
  if (!DATE_RE.test(startDate)) return { error: "Choose a start date." };
  if (!DATE_RE.test(endDate)) return { error: "Choose an end date." };
  if (endDate < startDate) return { error: "The end date is before the start date." };

  const slotTemplates = starts
    .map((start, index) => ({
      startTime: start,
      endTime: ends[index] ?? "",
      capacity: Number(capacities[index] ?? 1),
    }))
    // Blank rows in the slot builder are ignored rather than rejected.
    .filter((slot) => slot.startTime || slot.endTime);

  if (slotTemplates.length === 0) {
    return { error: "Add at least one time slot." };
  }
  for (const slot of slotTemplates) {
    if (!TIME_RE.test(slot.startTime) || !TIME_RE.test(slot.endTime)) {
      return { error: "Every slot needs a valid start and end time." };
    }
    if (slot.endTime <= slot.startTime) {
      return { error: `Slot ${slot.startTime} ends before it starts.` };
    }
    if (!Number.isInteger(slot.capacity) || slot.capacity < 1 || slot.capacity > 50) {
      return { error: "Agents needed per slot must be between 1 and 50." };
    }
  }

  const dates = dateRange(startDate, endDate, 31);

  const event = await prisma.event.create({
    data: {
      name,
      location,
      description: description || null,
      startDate,
      endDate,
      slots: {
        create: dates.flatMap((date) =>
          slotTemplates.map((slot) => ({ date, ...slot })),
        ),
      },
    },
    select: { id: true },
  });

  revalidateEvents();
  redirect(`/events/${event.id}`);
}

export async function setEventActive(formData: FormData): Promise<void> {
  await requireAdmin();
  const eventId = String(formData.get("eventId") ?? "");
  const isActive = formData.get("isActive") === "true";

  await prisma.event.update({ where: { id: eventId }, data: { isActive } });
  revalidateEvents(eventId);
}

export async function deleteEvent(formData: FormData): Promise<void> {
  await requireAdmin();
  const eventId = String(formData.get("eventId") ?? "");

  await prisma.event.delete({ where: { id: eventId } });
  revalidateEvents();
  redirect("/events");
}
