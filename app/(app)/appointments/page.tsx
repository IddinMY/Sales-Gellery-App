import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayKL } from "@/lib/time";
import {
  AppointmentCard,
  type AppointmentCardData,
} from "@/components/AppointmentCard";
import { SegmentedNav } from "@/components/SegmentedNav";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { CalendarIcon, PlusIcon } from "@/components/icons";

export const metadata = { title: "Appointments · Skyline" };

const CARD_SELECT = {
  id: true,
  clientName: true,
  clientPhone: true,
  date: true,
  startTime: true,
  endTime: true,
  status: true,
  gallery: {
    select: { name: true, project: { select: { name: true, code: true } } },
  },
  agent: { select: { id: true, name: true } },
} as const;

export default async function AppointmentsPage({
  searchParams,
}: PageProps<"/appointments">) {
  const user = await requireUser();
  const params = await searchParams;

  const when = params.when === "past" ? "past" : "upcoming";
  // Admins default to seeing the whole agency; agents only ever see their own.
  const scope =
    user.role === "ADMIN" ? (params.scope === "mine" ? "mine" : "all") : "mine";

  const today = todayKL();
  const agentFilter = scope === "mine" ? { agentId: user.id } : {};
  const dateFilter =
    when === "upcoming" ? { date: { gte: today } } : { date: { lt: today } };

  const [appointments, upcomingCount, pastCount] = await Promise.all([
    prisma.appointment.findMany({
      where: { ...agentFilter, ...dateFilter },
      select: CARD_SELECT,
      orderBy:
        when === "upcoming"
          ? [{ date: "asc" }, { startTime: "asc" }]
          : [{ date: "desc" }, { startTime: "desc" }],
      take: 100,
    }),
    prisma.appointment.count({
      where: { ...agentFilter, date: { gte: today }, status: "UPCOMING" },
    }),
    prisma.appointment.count({ where: { ...agentFilter, date: { lt: today } } }),
  ]);

  const scopeQuery = scope === "mine" ? "&scope=mine" : "";

  // Group by date so the list reads as a diary rather than a flat feed.
  const groups = new Map<string, AppointmentCardData[]>();
  for (const appointment of appointments) {
    const bucket = groups.get(appointment.date) ?? [];
    bucket.push(appointment);
    groups.set(appointment.date, bucket);
  }

  return (
    <>
      <PageHeader
        title="Appointments"
        subtitle={
          scope === "all" ? "Everyone's viewings" : "Your client viewings"
        }
        action={
          <LinkButton href="/appointments/new" size="sm">
            <PlusIcon width={16} height={16} />
            New
          </LinkButton>
        }
      />

      <div className="space-y-3 px-4">
        <SegmentedNav
          options={[
            {
              href: `/appointments?when=upcoming${scopeQuery}`,
              label: "Upcoming",
              active: when === "upcoming",
              count: upcomingCount,
            },
            {
              href: `/appointments?when=past${scopeQuery}`,
              label: "Past",
              active: when === "past",
              count: pastCount,
            },
          ]}
        />

        {user.role === "ADMIN" && (
          <SegmentedNav
            options={[
              {
                href: `/appointments?when=${when}`,
                label: "Whole agency",
                active: scope === "all",
              },
              {
                href: `/appointments?when=${when}&scope=mine`,
                label: "Only mine",
                active: scope === "mine",
              },
            ]}
          />
        )}

        <LinkButton
          href="/appointments/calendar"
          variant="secondary"
          className="w-full"
        >
          <CalendarIcon width={18} height={18} />
          Gallery calendar — check free slots
        </LinkButton>

        {appointments.length === 0 ? (
          <EmptyState
            icon={<CalendarIcon width={36} height={36} />}
            title={
              when === "upcoming"
                ? "No upcoming appointments"
                : "No past appointments"
            }
            description={
              when === "upcoming"
                ? "Book a viewing and it will show up here."
                : "Completed and cancelled viewings will be listed here."
            }
            action={
              when === "upcoming" ? (
                <LinkButton href="/appointments/new" size="sm">
                  <PlusIcon width={16} height={16} />
                  New appointment
                </LinkButton>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-5 pt-1">
            {[...groups.entries()].map(([date, items]) => (
              <section key={date}>
                <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  {new Intl.DateTimeFormat("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    timeZone: "UTC",
                  }).format(new Date(`${date}T00:00:00Z`))}
                  {date === today && (
                    <span className="ml-2 text-blue-600">Today</span>
                  )}
                </h2>
                <div className="space-y-2">
                  {items.map((appointment) => (
                    <AppointmentCard
                      key={appointment.id}
                      appointment={appointment}
                      showDate={false}
                      showAgent={scope === "all"}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
