import Link from "next/link";
import { AccentBar, Badge, Card } from "@/components/ui";
import { ClockIcon, MapPinIcon, UserIcon } from "@/components/icons";
import { statusLabel, statusTone } from "@/lib/appointments";
import { formatPhone } from "@/lib/phone";
import { formatTime, relativeDate } from "@/lib/time";

export type AppointmentCardData = {
  id: string;
  clientName: string;
  clientPhone: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  gallery: { name: string; project: { name: string; code: string } };
  agent: { id: string; name: string };
};

export function AppointmentCard({
  appointment,
  showDate = true,
  showAgent = false,
}: {
  appointment: AppointmentCardData;
  showDate?: boolean;
  showAgent?: boolean;
}) {
  const tone = statusTone(appointment.status);
  const dimmed =
    appointment.status === "CANCELLED" || appointment.status === "NO_SHOW";

  return (
    <Card className="relative overflow-hidden">
      <AccentBar tone={tone} />
      <Link
        href={`/appointments/${appointment.id}`}
        className="block py-3 pr-3 pl-4 transition-colors active:bg-slate-50"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p
              className={`truncate font-semibold ${
                dimmed ? "text-slate-500 line-through" : "text-slate-900"
              }`}
            >
              {appointment.clientName}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {formatPhone(appointment.clientPhone)}
            </p>
          </div>
          <Badge tone={tone}>{statusLabel(appointment.status)}</Badge>
        </div>

        <dl className="mt-2.5 space-y-1 text-sm text-slate-600">
          <div className="flex items-center gap-1.5">
            <ClockIcon width={15} height={15} className="shrink-0 text-slate-400" />
            <dd>
              {showDate && (
                <span className="font-medium text-slate-700">
                  {relativeDate(appointment.date)},{" "}
                </span>
              )}
              {formatTime(appointment.startTime)} – {formatTime(appointment.endTime)}
            </dd>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPinIcon width={15} height={15} className="shrink-0 text-slate-400" />
            <dd className="truncate">
              {appointment.gallery.name}
              <span className="text-slate-400">
                {" "}
                · {appointment.gallery.project.code}
              </span>
            </dd>
          </div>
          {showAgent && (
            <div className="flex items-center gap-1.5">
              <UserIcon width={15} height={15} className="shrink-0 text-slate-400" />
              <dd className="truncate">{appointment.agent.name}</dd>
            </div>
          )}
        </dl>
      </Link>
    </Card>
  );
}
