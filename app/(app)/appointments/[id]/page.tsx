import { notFound } from "next/navigation";
import { setAppointmentStatus } from "@/app/actions/appointments";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { statusLabel, statusTone } from "@/lib/appointments";
import { formatPhone, telLink, whatsappLink } from "@/lib/phone";
import {
  formatDateLong,
  formatDuration,
  formatTimeRange,
  todayKL,
} from "@/lib/time";
import { SubHeader } from "@/components/AppHeader";
import { Badge, Button, Card, LinkButton, SectionTitle } from "@/components/ui";
import {
  CalendarIcon,
  CheckIcon,
  MapPinIcon,
  PhoneIcon,
  UserIcon,
  WhatsAppIcon,
  XIcon,
} from "@/components/icons";

export const metadata = { title: "Appointment · Skyline" };

export default async function AppointmentDetailPage({
  params,
}: PageProps<"/appointments/[id]">) {
  const user = await requireUser();
  const { id } = await params;

  const appointment = await prisma.appointment.findUnique({
    where: { id },
    include: {
      agent: { select: { id: true, name: true, phone: true } },
      gallery: {
        include: { project: { select: { name: true, code: true } } },
      },
    },
  });

  if (!appointment) notFound();
  // Agents only see their own bookings; admins see everything.
  if (appointment.agentId !== user.id && user.role !== "ADMIN") notFound();

  const canEdit = appointment.agentId === user.id || user.role === "ADMIN";
  const isPast = appointment.date < todayKL();

  return (
    <>
      <SubHeader title="Appointment" backHref="/appointments" />

      <div className="space-y-3 px-4 pt-4">
        <Card className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-slate-900">
                {appointment.clientName}
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                {formatPhone(appointment.clientPhone)}
              </p>
            </div>
            <Badge tone={statusTone(appointment.status)}>
              {statusLabel(appointment.status)}
            </Badge>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <a
              href={whatsappLink(
                appointment.clientPhone,
                `Hi ${appointment.clientName}, this is ${user.name} from Skyline Properties regarding your viewing at ${appointment.gallery.name}.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-green-600 px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-700"
            >
              <WhatsAppIcon width={18} height={18} />
              WhatsApp
            </a>
            <a
              href={telLink(appointment.clientPhone)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-medium text-slate-700 ring-1 ring-slate-300 ring-inset transition-colors hover:bg-slate-50"
            >
              <PhoneIcon width={18} height={18} />
              Call
            </a>
          </div>
        </Card>

        <Card className="divide-y divide-slate-100">
          <Row
            icon={<CalendarIcon width={18} height={18} />}
            label={formatDateLong(appointment.date)}
            value={`${formatTimeRange(appointment.startTime, appointment.endTime)} · ${formatDuration(appointment.durationMins)}`}
          />
          <Row
            icon={<MapPinIcon width={18} height={18} />}
            label={appointment.gallery.name}
            value={appointment.gallery.address}
            hint={`${appointment.gallery.project.name} (${appointment.gallery.project.code})`}
          />
          <Row
            icon={<UserIcon width={18} height={18} />}
            label={appointment.agent.name}
            value="Handling agent"
          />
        </Card>

        {appointment.notes && (
          <Card className="p-4">
            <SectionTitle>Notes</SectionTitle>
            <p className="px-1 text-sm whitespace-pre-wrap text-slate-700">
              {appointment.notes}
            </p>
          </Card>
        )}

        {canEdit && (
          <div>
            <SectionTitle>Update status</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              <StatusButton
                id={appointment.id}
                status="COMPLETED"
                current={appointment.status}
                variant="success"
                icon={<CheckIcon width={16} height={16} />}
              >
                Completed
              </StatusButton>
              <StatusButton
                id={appointment.id}
                status="NO_SHOW"
                current={appointment.status}
                variant="danger"
                icon={<XIcon width={16} height={16} />}
              >
                No-show
              </StatusButton>
              <StatusButton
                id={appointment.id}
                status="CANCELLED"
                current={appointment.status}
                variant="secondary"
              >
                Cancelled
              </StatusButton>
              <StatusButton
                id={appointment.id}
                status="UPCOMING"
                current={appointment.status}
                variant="secondary"
              >
                Back to upcoming
              </StatusButton>
            </div>
            {isPast && appointment.status === "UPCOMING" && (
              <p className="mt-2 px-1 text-xs text-amber-700">
                This viewing has passed — mark it completed or no-show to keep
                your records tidy.
              </p>
            )}
          </div>
        )}

        <LinkButton
          href={`/appointments/calendar?galleryId=${appointment.galleryId}&date=${appointment.date}`}
          variant="secondary"
          className="w-full"
        >
          <CalendarIcon width={18} height={18} />
          View this gallery&apos;s day
        </LinkButton>
      </div>
    </>
  );
}

function Row({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex gap-3 p-4">
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <div className="min-w-0">
        <p className="font-medium text-slate-900">{label}</p>
        <p className="text-sm text-slate-600">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
      </div>
    </div>
  );
}

function StatusButton({
  id,
  status,
  current,
  variant,
  icon,
  children,
}: {
  id: string;
  status: string;
  current: string;
  variant: "success" | "danger" | "secondary";
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  const isCurrent = current === status;
  return (
    <form action={setAppointmentStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <Button
        type="submit"
        variant={variant}
        className="w-full"
        disabled={isCurrent}
      >
        {icon}
        {children}
      </Button>
    </form>
  );
}
