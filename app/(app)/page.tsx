import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addDays, formatTimeRange, relativeDate, todayKL } from "@/lib/time";
import { AppointmentCard } from "@/components/AppointmentCard";
import { DutyShiftCard } from "@/components/DutyShiftCard";
import {
  AccentBar,
  Badge,
  Card,
  EmptyState,
  LinkButton,
  SectionTitle,
} from "@/components/ui";
import {
  BoardIcon,
  CalendarIcon,
  ChevronRightIcon,
  EventIcon,
  MapPinIcon,
  PlusIcon,
  RosterIcon,
  SwapIcon,
} from "@/components/icons";

export const metadata = { title: "Home · Skyline Sales Gallery" };

export default async function DashboardPage() {
  const user = await requireUser();
  const today = todayKL();
  const horizon = addDays(today, 7);

  const [appointments, shifts, signups, pendingSwaps] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        agentId: user.id,
        status: "UPCOMING",
        date: { gte: today, lte: horizon },
      },
      select: {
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
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      take: 10,
    }),
    prisma.dutyShift.findMany({
      where: {
        agentId: user.id,
        status: { not: "CANCELLED" },
        date: { gte: today, lte: horizon },
      },
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        type: true,
        status: true,
        checkedInAt: true,
        checkedOutAt: true,
        gallery: {
          select: { id: true, name: true, project: { select: { code: true } } },
        },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      take: 10,
    }),
    prisma.eventSignup.findMany({
      where: { agentId: user.id, slot: { date: { gte: today, lte: horizon } } },
      include: {
        slot: {
          include: { event: { select: { id: true, name: true, location: true } } },
        },
      },
      orderBy: [{ slot: { date: "asc" } }, { slot: { startTime: "asc" } }],
      take: 10,
    }),
    prisma.swapRequest.count({
      where: { toAgentId: user.id, status: "PENDING" },
    }),
  ]);

  const todayShifts = shifts.filter((shift) => shift.date === today);
  const laterShifts = shifts.filter((shift) => shift.date > today);
  const firstName = user.name.split(" ")[0];

  return (
    <>
      <div className="px-4 pt-5 pb-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Hi {firstName} 👋
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          {new Intl.DateTimeFormat("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          }).format(new Date(`${today}T00:00:00Z`))}
        </p>
      </div>

      <div className="space-y-6 px-4">
        {/* Quick actions ------------------------------------------------- */}
        <div className="grid grid-cols-3 gap-2">
          <ShortcutCard
            href="/appointments/new"
            label="New booking"
            icon={<PlusIcon width={20} height={20} />}
            tone="blue"
          />
          <ShortcutCard
            href="/roster"
            label="Duty roster"
            icon={<RosterIcon width={20} height={20} />}
            tone="green"
          />
          <ShortcutCard
            href="/board"
            label="Today's board"
            icon={<BoardIcon width={20} height={20} />}
            tone="amber"
          />
        </div>

        {pendingSwaps > 0 && (
          <Link href="/roster/swaps" className="block">
            <Card className="relative overflow-hidden">
              <AccentBar tone="amber" />
              <div className="flex items-center gap-3 py-3 pr-3 pl-4">
                <SwapIcon width={20} height={20} className="text-amber-600" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-900">
                    {pendingSwaps} swap request
                    {pendingSwaps > 1 ? "s" : ""} waiting for you
                  </p>
                  <p className="text-xs text-slate-500">
                    Tap to accept or decline
                  </p>
                </div>
                <ChevronRightIcon className="text-slate-400" />
              </div>
            </Card>
          </Link>
        )}

        {/* On duty today -------------------------------------------------- */}
        {todayShifts.length > 0 && (
          <section>
            <SectionTitle>You&apos;re on duty today</SectionTitle>
            <div className="space-y-2">
              {todayShifts.map((shift) => (
                <DutyShiftCard key={shift.id} shift={shift} today={today} />
              ))}
            </div>
          </section>
        )}

        {/* Appointments --------------------------------------------------- */}
        <section>
          <SectionTitle
            action={
              <Link
                href="/appointments"
                className="text-xs font-medium text-blue-600"
              >
                See all
              </Link>
            }
          >
            My appointments · next 7 days
          </SectionTitle>
          {appointments.length === 0 ? (
            <EmptyState
              icon={<CalendarIcon width={32} height={32} />}
              title="No viewings booked"
              description="Your next 7 days are clear."
              action={
                <LinkButton href="/appointments/new" size="sm">
                  <PlusIcon width={16} height={16} />
                  New appointment
                </LinkButton>
              }
            />
          ) : (
            <div className="space-y-2">
              {appointments.map((appointment) => (
                <AppointmentCard
                  key={appointment.id}
                  appointment={appointment}
                />
              ))}
            </div>
          )}
        </section>

        {/* Upcoming duties ------------------------------------------------ */}
        <section>
          <SectionTitle
            action={
              <Link href="/roster" className="text-xs font-medium text-blue-600">
                Full roster
              </Link>
            }
          >
            My upcoming duties
          </SectionTitle>
          {laterShifts.length === 0 ? (
            <EmptyState
              icon={<RosterIcon width={32} height={32} />}
              title="No duties this week"
              description="Claim an open shift from the roster if you want one."
              action={
                <LinkButton href="/roster?tab=open" size="sm" variant="secondary">
                  See open shifts
                </LinkButton>
              }
            />
          ) : (
            <div className="space-y-2">
              {laterShifts.map((shift) => (
                <DutyShiftCard key={shift.id} shift={shift} today={today} />
              ))}
            </div>
          )}
        </section>

        {/* Events --------------------------------------------------------- */}
        <section>
          <SectionTitle
            action={
              <Link href="/events" className="text-xs font-medium text-blue-600">
                All events
              </Link>
            }
          >
            My events
          </SectionTitle>
          {signups.length === 0 ? (
            <EmptyState
              icon={<EventIcon width={32} height={32} />}
              title="Not signed up for anything"
              description="Mall fairs and roadshows you join will appear here."
              action={
                <LinkButton href="/events" size="sm" variant="secondary">
                  Browse events
                </LinkButton>
              }
            />
          ) : (
            <div className="space-y-2">
              {signups.map((signup) => (
                <Card key={signup.id} className="relative overflow-hidden">
                  <AccentBar tone="orange" />
                  <Link
                    href={`/events/${signup.slot.event.id}`}
                    className="block py-3 pr-3 pl-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate font-semibold text-slate-900">
                        {signup.slot.event.name}
                      </p>
                      <Badge tone="orange">
                        {relativeDate(signup.slot.date, today)}
                      </Badge>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                      <MapPinIcon
                        width={15}
                        height={15}
                        className="shrink-0 text-slate-400"
                      />
                      <span className="truncate">{signup.slot.event.location}</span>
                    </p>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {formatTimeRange(signup.slot.startTime, signup.slot.endTime)}
                    </p>
                  </Link>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function ShortcutCard({
  href,
  label,
  icon,
  tone,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  tone: "blue" | "green" | "amber";
}) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 ring-blue-600/15",
    green: "bg-green-50 text-green-700 ring-green-600/15",
    amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  };
  return (
    <Link
      href={href}
      className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-4 text-center text-xs font-semibold ring-1 ring-inset transition-transform active:scale-95 ${tones[tone]}`}
    >
      {icon}
      {label}
    </Link>
  );
}
