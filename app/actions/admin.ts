"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { ROLES, type Role } from "@/lib/constants";
import { isValidPhone, normalizePhone } from "@/lib/phone";

export type ActionState = { error?: string; ok?: string } | null;

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function revalidateAdmin(): void {
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
  revalidatePath("/admin/galleries");
  revalidatePath("/admin/agents");
  revalidatePath("/board");
}

// ---------------------------------------------------------------- projects

export async function createProject(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const developer = String(formData.get("developer") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();

  if (!name) return { error: "Enter the project name." };
  if (!/^[A-Z0-9]{2,8}$/.test(code)) {
    return { error: "Code must be 2–8 letters or digits, e.g. RSD." };
  }
  if (!developer) return { error: "Enter the developer." };
  if (!location) return { error: "Enter the project location." };

  const existing = await prisma.project.findUnique({ where: { code } });
  if (existing) return { error: `Code ${code} is already used by another project.` };

  await prisma.project.create({ data: { name, code, developer, location } });

  revalidateAdmin();
  return { ok: `Created ${name}.` };
}

export async function toggleProject(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const isActive = formData.get("isActive") === "true";

  await prisma.project.update({ where: { id }, data: { isActive } });
  revalidateAdmin();
}

// --------------------------------------------------------------- galleries

export async function createGallery(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const projectId = String(formData.get("projectId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const openTime = String(formData.get("openTime") ?? "");
  const closeTime = String(formData.get("closeTime") ?? "");
  const viewingCapacity = Number(formData.get("viewingCapacity") ?? 2);

  if (!projectId) return { error: "Choose the project this gallery belongs to." };
  if (!name) return { error: "Enter the gallery name." };
  if (!address) return { error: "Enter the address." };
  if (!TIME_RE.test(openTime) || !TIME_RE.test(closeTime)) {
    return { error: "Enter valid opening and closing times." };
  }
  if (closeTime <= openTime) {
    return { error: "Closing time must be after opening time." };
  }
  if (!Number.isInteger(viewingCapacity) || viewingCapacity < 1 || viewingCapacity > 20) {
    return { error: "Viewing capacity must be between 1 and 20." };
  }

  await prisma.gallery.create({
    data: { projectId, name, address, openTime, closeTime, viewingCapacity },
  });

  revalidateAdmin();
  return { ok: `Created ${name}.` };
}

export async function updateGallery(formData: FormData): Promise<void> {
  await requireAdmin();

  const id = String(formData.get("id") ?? "");
  const openTime = String(formData.get("openTime") ?? "");
  const closeTime = String(formData.get("closeTime") ?? "");
  const viewingCapacity = Number(formData.get("viewingCapacity") ?? 2);

  if (!TIME_RE.test(openTime) || !TIME_RE.test(closeTime)) return;
  if (closeTime <= openTime) return;
  if (!Number.isInteger(viewingCapacity) || viewingCapacity < 1 || viewingCapacity > 20) {
    return;
  }

  await prisma.gallery.update({
    where: { id },
    data: { openTime, closeTime, viewingCapacity },
  });

  revalidateAdmin();
}

export async function toggleGallery(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const isActive = formData.get("isActive") === "true";

  await prisma.gallery.update({ where: { id }, data: { isActive } });
  revalidateAdmin();
}

// ------------------------------------------------------------------ agents

export async function createUser(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const role = String(formData.get("role") ?? "AGENT");
  const password = String(formData.get("password") ?? "");

  if (!name) return { error: "Enter the agent's name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Enter a valid email address." };
  }
  if (!isValidPhone(phone)) {
    return { error: "Enter a valid Malaysian phone number, e.g. 012-345 6789." };
  }
  if (!ROLES.includes(role as Role)) return { error: "Choose a valid role." };
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { error: "That email is already registered." };

  await prisma.user.create({
    data: {
      name,
      email,
      phone: normalizePhone(phone),
      role,
      passwordHash: await hashPassword(password),
    },
  });

  revalidateAdmin();
  return { ok: `Added ${name}.` };
}

export async function toggleUser(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const isActive = formData.get("isActive") === "true";

  // Never let an admin lock themselves out.
  if (id === admin.id) return;

  await prisma.user.update({ where: { id }, data: { isActive } });
  revalidateAdmin();
}

export async function updateUserPhone(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const phone = String(formData.get("phone") ?? "").trim();

  // The board's WhatsApp hand-over links depend on this being correct.
  if (!isValidPhone(phone)) return;

  await prisma.user.update({
    where: { id },
    data: { phone: normalizePhone(phone) },
  });
  revalidateAdmin();
}
