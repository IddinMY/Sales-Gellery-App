"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { findOverlapping } from "@/lib/appointments";
import { APPOINTMENT_STATUSES, type AppointmentStatus } from "@/lib/constants";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { addMinutes, formatTime, todayKL } from "@/lib/time";

export type ActionState = { error?: string } | null;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function createAppointment(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const galleryId = String(formData.get("galleryId") ?? "");
  const date = String(formData.get("date") ?? "");
  const startTime = String(formData.get("startTime") ?? "");
  const durationMins = Number(formData.get("durationMins") ?? 60);
  const clientName = String(formData.get("clientName") ?? "").trim();
  const clientPhoneRaw = String(formData.get("clientPhone") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (!galleryId) return { error: "Choose a sales gallery." };
  if (!DATE_RE.test(date)) return { error: "Choose a valid date." };
  if (!TIME_RE.test(startTime)) return { error: "Choose a valid start time." };
  if (!Number.isFinite(durationMins) || durationMins < 15 || durationMins > 480) {
    return { error: "Choose a valid duration." };
  }
  if (!clientName) return { error: "Enter the client's name." };
  if (!isValidPhone(clientPhoneRaw)) {
    return { error: "Enter a valid Malaysian phone number, e.g. 012-345 6789." };
  }
  if (date < todayKL()) {
    return { error: "That date is in the past. Pick today or later." };
  }

  const endTime = addMinutes(startTime, durationMins);
  if (endTime <= startTime) {
    return { error: "The appointment would run past midnight. Shorten it." };
  }

  const gallery = await prisma.gallery.findUnique({
    where: { id: galleryId },
    select: { id: true, viewingCapacity: true, isActive: true },
  });
  if (!gallery || !gallery.isActive) {
    return { error: "That sales gallery is no longer available." };
  }

  const overlapping = await findOverlapping({
    galleryId,
    date,
    startTime,
    endTime,
  });
  if (overlapping.length >= gallery.viewingCapacity) {
    const names = overlapping.map((a) => a.agent.name).join(", ");
    return {
      error: `This gallery is fully booked between ${formatTime(startTime)} and ${formatTime(
        endTime,
      )} (${overlapping.length} of ${gallery.viewingCapacity} in use by ${names}). Pick another time.`,
    };
  }

  const appointment = await prisma.appointment.create({
    data: {
      galleryId,
      agentId: user.id,
      clientName,
      clientPhone: normalizePhone(clientPhoneRaw),
      notes: notes || null,
      date,
      startTime,
      endTime,
      durationMins,
    },
    select: { id: true },
  });

  revalidatePath("/appointments");
  revalidatePath("/");
  // Land on the booking itself — the agent usually wants to WhatsApp the
  // client a confirmation straight away.
  redirect(`/appointments/${appointment.id}`);
}

export async function setAppointmentStatus(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");

  if (!APPOINTMENT_STATUSES.includes(status as AppointmentStatus)) return;

  const appointment = await prisma.appointment.findUnique({
    where: { id },
    select: { agentId: true },
  });
  if (!appointment) return;

  // Agents manage their own bookings; admins manage everyone's.
  if (appointment.agentId !== user.id && user.role !== "ADMIN") return;

  await prisma.appointment.update({ where: { id }, data: { status } });

  revalidatePath("/appointments");
  revalidatePath(`/appointments/${id}`);
  revalidatePath("/");
}
