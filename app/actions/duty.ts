"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { SHIFT_PRESETS, type ShiftType } from "@/lib/constants";
import { dateRange, nowTimeKL, todayKL } from "@/lib/time";

export type ActionState = { error?: string; ok?: string } | null;

function revalidateDuty(): void {
  revalidatePath("/roster");
  revalidatePath("/roster/swaps");
  revalidatePath("/board");
  revalidatePath("/");
}

/**
 * First-come-first-serve claim. The `agentId: null` filter is part of the
 * UPDATE itself, so two agents tapping at the same moment can't both win —
 * the loser's updateMany matches zero rows.
 */
export async function claimShift(formData: FormData): Promise<void> {
  const user = await requireUser();
  const shiftId = String(formData.get("shiftId") ?? "");

  const result = await prisma.dutyShift.updateMany({
    where: { id: shiftId, agentId: null, status: "OPEN" },
    data: { agentId: user.id, status: "ASSIGNED" },
  });

  if (result.count === 0) {
    redirect("/roster?error=claimed");
  }
  revalidateDuty();
}

/** Give up a shift you claimed, putting it back on the open board. */
export async function releaseShift(formData: FormData): Promise<void> {
  const user = await requireUser();
  const shiftId = String(formData.get("shiftId") ?? "");

  const shift = await prisma.dutyShift.findUnique({
    where: { id: shiftId },
    select: { agentId: true, date: true, checkedInAt: true },
  });
  if (!shift) return;
  if (shift.agentId !== user.id && user.role !== "ADMIN") return;
  if (shift.date < todayKL() || shift.checkedInAt) return;

  await prisma.$transaction([
    // Any pending swap on this shift is meaningless once it is unassigned.
    prisma.swapRequest.updateMany({
      where: { shiftId, status: "PENDING" },
      data: { status: "CANCELLED", respondedAt: new Date() },
    }),
    prisma.dutyShift.update({
      where: { id: shiftId },
      data: { agentId: null, status: "OPEN" },
    }),
  ]);

  revalidateDuty();
}

export async function checkIn(formData: FormData): Promise<void> {
  const user = await requireUser();
  const shiftId = String(formData.get("shiftId") ?? "");

  await prisma.dutyShift.updateMany({
    where: {
      id: shiftId,
      agentId: user.id,
      date: todayKL(),
      checkedInAt: null,
    },
    data: { checkedInAt: nowTimeKL() },
  });

  revalidateDuty();
}

export async function checkOut(formData: FormData): Promise<void> {
  const user = await requireUser();
  const shiftId = String(formData.get("shiftId") ?? "");

  await prisma.dutyShift.updateMany({
    where: {
      id: shiftId,
      agentId: user.id,
      date: todayKL(),
      checkedInAt: { not: null },
      checkedOutAt: null,
    },
    data: { checkedOutAt: nowTimeKL() },
  });

  revalidateDuty();
}

// ------------------------------------------------------------------- swaps

export async function requestSwap(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const shiftId = String(formData.get("shiftId") ?? "");
  const toAgentId = String(formData.get("toAgentId") ?? "");
  const message = String(formData.get("message") ?? "").trim();

  if (!toAgentId) return { error: "Choose the agent you want to swap with." };

  const shift = await prisma.dutyShift.findUnique({
    where: { id: shiftId },
    select: { id: true, agentId: true, date: true, status: true },
  });
  if (!shift) return { error: "That duty no longer exists." };
  if (shift.agentId !== user.id) {
    return { error: "You can only hand over a duty that is assigned to you." };
  }
  if (shift.date < todayKL()) {
    return { error: "That duty has already passed." };
  }
  if (toAgentId === user.id) {
    return { error: "Pick a different agent." };
  }

  const existing = await prisma.swapRequest.findFirst({
    where: { shiftId, status: "PENDING" },
  });
  if (existing) {
    return { error: "There is already a pending swap request for this duty." };
  }

  const target = await prisma.user.findFirst({
    where: { id: toAgentId, isActive: true },
    select: { id: true },
  });
  if (!target) return { error: "That agent is not available." };

  await prisma.swapRequest.create({
    data: { shiftId, fromAgentId: user.id, toAgentId, message: message || null },
  });

  revalidateDuty();
  redirect("/roster/swaps?sent=1");
}

/**
 * Accepting a swap reassigns the shift and rejects it in one transaction, and
 * re-checks that the requester still owns the shift so a stale request can't
 * steal a duty that has since moved on.
 */
export async function respondToSwap(formData: FormData): Promise<void> {
  const user = await requireUser();
  const swapId = String(formData.get("swapId") ?? "");
  const decision = String(formData.get("decision") ?? "");

  const swap = await prisma.swapRequest.findUnique({
    where: { id: swapId },
    include: { shift: { select: { id: true, agentId: true, date: true } } },
  });
  if (!swap || swap.status !== "PENDING" || swap.toAgentId !== user.id) return;

  if (decision === "accept") {
    if (swap.shift.agentId !== swap.fromAgentId) {
      // The shift changed hands since the request was made.
      await prisma.swapRequest.update({
        where: { id: swapId },
        data: { status: "CANCELLED", respondedAt: new Date() },
      });
      redirect("/roster/swaps?error=stale");
    }

    await prisma.$transaction([
      prisma.dutyShift.update({
        where: { id: swap.shiftId },
        data: { agentId: user.id, status: "ASSIGNED" },
      }),
      prisma.swapRequest.update({
        where: { id: swapId },
        data: { status: "ACCEPTED", respondedAt: new Date() },
      }),
    ]);
  } else {
    await prisma.swapRequest.update({
      where: { id: swapId },
      data: { status: "DECLINED", respondedAt: new Date() },
    });
  }

  revalidateDuty();
}

export async function cancelSwap(formData: FormData): Promise<void> {
  const user = await requireUser();
  const swapId = String(formData.get("swapId") ?? "");

  await prisma.swapRequest.updateMany({
    where: { id: swapId, fromAgentId: user.id, status: "PENDING" },
    data: { status: "CANCELLED", respondedAt: new Date() },
  });

  revalidateDuty();
}

// ------------------------------------------------------------- admin: roster

export async function createShifts(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const admin = await requireAdmin();

  const galleryId = String(formData.get("galleryId") ?? "");
  const startDate = String(formData.get("startDate") ?? "");
  const endDate = String(formData.get("endDate") ?? "");
  const types = formData.getAll("types").map(String) as ShiftType[];
  const assignment = String(formData.get("assignment") ?? "open");
  const agentId = String(formData.get("agentId") ?? "");
  const skipWeekends = formData.get("skipWeekends") === "on";

  if (!galleryId) return { error: "Choose a sales gallery." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return { error: "Choose a start date." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return { error: "Choose an end date." };
  }
  if (endDate < startDate) {
    return { error: "The end date is before the start date." };
  }
  if (types.length === 0) {
    return { error: "Pick at least one shift — morning, evening or full day." };
  }
  if (assignment === "assign" && !agentId) {
    return { error: "Choose the agent to assign, or post the shifts as open." };
  }

  const dates = dateRange(startDate, endDate).filter((date) => {
    if (!skipWeekends) return true;
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    return day !== 0 && day !== 6;
  });
  if (dates.length === 0) {
    return { error: "That range has no dates left after skipping weekends." };
  }

  // Don't create a second shift of the same type on the same day.
  const existing = await prisma.dutyShift.findMany({
    where: { galleryId, date: { in: dates }, status: { not: "CANCELLED" } },
    select: { date: true, type: true },
  });
  const taken = new Set(existing.map((s) => `${s.date}|${s.type}`));

  const rows = [];
  for (const date of dates) {
    for (const type of types) {
      const preset = SHIFT_PRESETS[type];
      if (!preset || taken.has(`${date}|${type}`)) continue;
      rows.push({
        galleryId,
        agentId: assignment === "assign" ? agentId : null,
        date,
        startTime: preset.startTime,
        endTime: preset.endTime,
        type,
        status: assignment === "assign" ? "ASSIGNED" : "OPEN",
        createdById: admin.id,
      });
    }
  }

  if (rows.length === 0) {
    return { error: "Those shifts already exist for this gallery." };
  }

  await prisma.dutyShift.createMany({ data: rows });

  revalidateDuty();
  redirect(`/roster?date=${dates[0]}&galleryId=${galleryId}&created=${rows.length}`);
}

export async function assignShift(formData: FormData): Promise<void> {
  await requireAdmin();
  const shiftId = String(formData.get("shiftId") ?? "");
  const agentId = String(formData.get("agentId") ?? "");

  await prisma.dutyShift.update({
    where: { id: shiftId },
    data: agentId
      ? { agentId, status: "ASSIGNED" }
      : { agentId: null, status: "OPEN" },
  });

  revalidateDuty();
}

export async function deleteShift(formData: FormData): Promise<void> {
  await requireAdmin();
  const shiftId = String(formData.get("shiftId") ?? "");
  await prisma.dutyShift.delete({ where: { id: shiftId } });
  revalidateDuty();
}
