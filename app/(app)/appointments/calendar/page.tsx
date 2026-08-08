import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { OCCUPYING_STATUSES, buildDayGrid, statusTone } from "@/lib/appointments";
import { shiftTypeLabel } from "@/lib/duty";
import {
  addDays,
  formatTime,
  formatTimeRange,
  relativeDate,
  rangesOverlap,
  todayKL,
} from "@/lib/time";
import { SubHeader } from "@/components/AppHeader";
import { GalleryDayPicker } from "./GalleryDayPicker";
import {
  Badge,
  Card,
  EmptyState,
  LinkButton,
  SectionTitle,
  cn,
} from "@/components/ui";
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
} from "@/components/icons";

export const metadata = { title: "Gallery calendar · Skyline" };

export default async function CalendarPage({
  searchParams,
}: PageProps<"/appointments/calendar">) {
  await requireUser();
  const params = await searchParams;

  const galleries = await prisma.gallery.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      openTime: true,
      closeTime: true,
      viewingCapacity: true,
      project: { select: { code: true, name: true } },
    },
    orderBy: [{ project: { name: "asc" } }, { name: "asc" }],
  });

  if (galleries.length === 0) {
    return (
      <>
        <SubHeader title="Gallery calendar" backHref="/appointments" />
        <div className="px-4 pt-6">
          <EmptyState
            title="No galleries yet"
            description="An admin needs to add a sales gallery first."
          />
        </div>
      </>
    );
  }

  const gallery =
    galleries.find((g) => g.id === params.galleryId) ?? galleries[0];
  const date =
    typeof params.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : todayKL();

  const [appointments, shifts] = await Promise.all([
    prisma.appointment.findMany({
      where: { galleryId: gallery.id, date },
      include: { agent: { select: { id: true, name: true } } },
      orderBy: { startTime: "asc" },
    }),
    prisma.dutyShift.findMany({
      where: { galleryId: gallery.id, date, status: { not: "CANCELLED" } },
      include: { agent: { select: { id: true, name: true } } },
      orderBy: { startTime: "asc" },
    }),
  ]);

  const occupying = appointments.filter((a) =>
    (OCCUPYING_STATUSES as readonly string[]).includes(a.status),
  );

  // Half-hour rows across opening hours, each showing how much of the
  // gallery's viewing capacity is already taken.
  const rows = buildDayGrid(gallery.openTime, gallery.closeTime).map((row) => {
    const booked = occupying.filter((a) =>
      rangesOverlap(a.startTime, a.endTime, row.start, row.end),
    );
    return { ...row, booked, full: booked.length >= gallery.viewingCapacity };
  });

  const linkFor = (nextDate: string) =>
    `/appointments/calendar?galleryId=${gallery.id}&date=${nextDate}`;

  return (
    <>
      <SubHeader title="Gallery calendar" backHref="/appointments" />

      <div className="space-y-4 px-4 pt-4">
        <GalleryDayPicker
          galleries={galleries}
          galleryId={gallery.id}
          date={date}
        />

        <div className="flex items-center justify-between gap-2">
          <Link
            href={linkFor(addDays(date, -1))}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-200"
            aria-label="Previous day"
          >
            <ChevronLeftIcon />
          </Link>
          <div className="text-center">
            <p className="font-semibold text-slate-900">{relativeDate(date)}</p>
            <p className="text-xs text-slate-500">
              Open {formatTime(gallery.openTime)} –{" "}
              {formatTime(gallery.closeTime)} · capacity{" "}
              {gallery.viewingCapacity}
            </p>
          </div>
          <Link
            href={linkFor(addDays(date, 1))}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-200"
            aria-label="Next day"
          >
            <ChevronRightIcon />
          </Link>
        </div>

        {/* Who is opening the gallery that day — context for booking. */}
        <div>
          <SectionTitle>On duty</SectionTitle>
          {shifts.length === 0 ? (
            <Card className="p-3">
              <p className="text-sm text-amber-700">
                Nobody is rostered here on this date.
              </p>
            </Card>
          ) : (
            <div className="flex flex-wrap gap-2">
              {shifts.map((shift) => (
                <Badge
                  key={shift.id}
                  tone={shift.agent ? "green" : "amber"}
                  className="px-2.5 py-1"
                >
                  {shift.agent ? shift.agent.name : "Unclaimed"} ·{" "}
                  {shiftTypeLabel(shift.type)}{" "}
                  {formatTimeRange(shift.startTime, shift.endTime)}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div>
          <SectionTitle>
            Bookings ({appointments.length})
          </SectionTitle>
          {appointments.length === 0 ? (
            <EmptyState
              icon={<CalendarIcon width={32} height={32} />}
              title="Nothing booked"
              description="The whole day is free at this gallery."
            />
          ) : (
            <div className="space-y-2">
              {appointments.map((appointment) => (
                <Card key={appointment.id} className="p-3">
                  <Link
                    href={`/appointments/${appointment.id}`}
                    className="flex items-center gap-3"
                  >
                    <div className="w-20 shrink-0 text-sm">
                      <p className="font-semibold text-slate-900">
                        {formatTime(appointment.startTime)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatTime(appointment.endTime)}
                      </p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-900">
                        {appointment.clientName}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {appointment.agent.name}
                      </p>
                    </div>
                    <Badge tone={statusTone(appointment.status)}>
                      {appointment.status === "UPCOMING"
                        ? "Booked"
                        : appointment.status === "NO_SHOW"
                          ? "No-show"
                          : appointment.status.charAt(0) +
                            appointment.status.slice(1).toLowerCase()}
                    </Badge>
                  </Link>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div>
          <SectionTitle>Free slots</SectionTitle>
          <Card className="divide-y divide-slate-100 overflow-hidden">
            {rows.map((row) => (
              <div
                key={row.start}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 text-sm",
                  row.full ? "bg-slate-50" : "bg-white",
                )}
              >
                <span className="w-16 shrink-0 font-medium tabular-nums text-slate-500">
                  {formatTime(row.start)}
                </span>
                <span className="flex-1">
                  {row.booked.length === 0 ? (
                    <span className="text-green-700">Free</span>
                  ) : (
                    <span className="truncate text-slate-600">
                      {row.booked.map((a) => a.clientName).join(", ")}
                    </span>
                  )}
                </span>
                <Badge tone={row.full ? "gray" : row.booked.length ? "blue" : "green"}>
                  {row.booked.length}/{gallery.viewingCapacity}
                </Badge>
              </div>
            ))}
          </Card>
        </div>

        <LinkButton
          href={`/appointments/new?galleryId=${gallery.id}&date=${date}`}
          className="w-full"
        >
          <PlusIcon width={18} height={18} />
          Book a viewing here
        </LinkButton>
      </div>
    </>
  );
}
