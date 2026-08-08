import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { shiftTypeLabel } from "@/lib/duty";
import { formatDateLong, formatTimeRange } from "@/lib/time";
import { SubHeader } from "@/components/AppHeader";
import { Card } from "@/components/ui";
import { RequestSwapForm } from "./RequestSwapForm";

export const metadata = { title: "Request a swap · Skyline" };

export default async function NewSwapPage({
  searchParams,
}: PageProps<"/roster/swaps/new">) {
  const user = await requireUser();
  const params = await searchParams;
  const shiftId = typeof params.shiftId === "string" ? params.shiftId : "";

  const shift = await prisma.dutyShift.findUnique({
    where: { id: shiftId },
    include: {
      gallery: { select: { name: true, project: { select: { code: true } } } },
    },
  });

  // Only the agent holding the shift can hand it over.
  if (!shift || shift.agentId !== user.id) notFound();

  const agents = await prisma.user.findMany({
    where: { isActive: true, role: "AGENT", id: { not: user.id } },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <SubHeader title="Request a swap" backHref="/roster" />

      <div className="px-4 pt-4">
        <Card className="p-4">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Duty you want covered
          </p>
          <p className="mt-1.5 font-semibold text-slate-900">
            {shift.gallery.name}
            <span className="ml-1.5 text-sm font-normal text-slate-400">
              {shift.gallery.project.code}
            </span>
          </p>
          <p className="text-sm text-slate-600">
            {formatDateLong(shift.date)}
          </p>
          <p className="text-sm text-slate-600">
            {shiftTypeLabel(shift.type)} ·{" "}
            {formatTimeRange(shift.startTime, shift.endTime)}
          </p>
        </Card>
      </div>

      <div className="pt-4">
        <RequestSwapForm shiftId={shift.id} agents={agents} />
      </div>
    </>
  );
}
