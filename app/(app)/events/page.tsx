import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDate, todayKL } from "@/lib/time";
import { SegmentedNav } from "@/components/SegmentedNav";
import {
  AccentBar,
  Badge,
  Card,
  EmptyState,
  LinkButton,
  PageHeader,
} from "@/components/ui";
import {
  ChevronRightIcon,
  EventIcon,
  MapPinIcon,
  PlusIcon,
  UsersIcon,
} from "@/components/icons";

export const metadata = { title: "Events · Skyline" };

export default async function EventsPage({
  searchParams,
}: PageProps<"/events">) {
  const user = await requireUser();
  const params = await searchParams;
  const today = todayKL();
  const when = params.when === "past" ? "past" : "upcoming";

  const events = await prisma.event.findMany({
    where:
      when === "upcoming"
        ? { endDate: { gte: today }, isActive: true }
        : { endDate: { lt: today } },
    include: {
      slots: {
        select: {
          id: true,
          capacity: true,
          _count: { select: { signups: true } },
          signups: { where: { agentId: user.id }, select: { id: true } },
        },
      },
    },
    orderBy: { startDate: when === "upcoming" ? "asc" : "desc" },
    take: 50,
  });

  return (
    <>
      <PageHeader
        title="Events"
        subtitle="Mall fairs and roadshows"
        action={
          user.role === "ADMIN" ? (
            <LinkButton href="/events/new" size="sm">
              <PlusIcon width={16} height={16} />
              New
            </LinkButton>
          ) : undefined
        }
      />

      <div className="space-y-3 px-4">
        <SegmentedNav
          options={[
            { href: "/events", label: "Upcoming", active: when === "upcoming" },
            {
              href: "/events?when=past",
              label: "Past",
              active: when === "past",
            },
          ]}
        />

        {events.length === 0 ? (
          <EmptyState
            icon={<EventIcon width={36} height={36} />}
            title={when === "upcoming" ? "No upcoming events" : "No past events"}
            description={
              when === "upcoming"
                ? "Fairs and roadshows created by your admin will appear here."
                : undefined
            }
            action={
              user.role === "ADMIN" && when === "upcoming" ? (
                <LinkButton href="/events/new" size="sm">
                  <PlusIcon width={16} height={16} />
                  Create an event
                </LinkButton>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-2">
            {events.map((event) => {
              const capacity = event.slots.reduce(
                (total, slot) => total + slot.capacity,
                0,
              );
              const taken = event.slots.reduce(
                (total, slot) => total + slot._count.signups,
                0,
              );
              const remaining = capacity - taken;
              const joined = event.slots.filter(
                (slot) => slot.signups.length > 0,
              ).length;
              const live =
                event.startDate <= today && event.endDate >= today;

              return (
                <Card key={event.id} className="relative overflow-hidden">
                  <AccentBar tone="orange" />
                  <Link
                    href={`/events/${event.id}`}
                    className="flex items-center gap-3 py-3 pr-3 pl-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="min-w-0 truncate font-semibold text-slate-900">
                          {event.name}
                        </p>
                        {live && <Badge tone="orange">On now</Badge>}
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                        <MapPinIcon
                          width={14}
                          height={14}
                          className="shrink-0 text-slate-400"
                        />
                        <span className="truncate">{event.location}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatDate(event.startDate)}
                        {event.endDate !== event.startDate &&
                          ` – ${formatDate(event.endDate)}`}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge tone={remaining > 0 ? "green" : "gray"}>
                          <UsersIcon width={12} height={12} />
                          {remaining > 0
                            ? `${remaining} slot${remaining > 1 ? "s" : ""} left`
                            : "Full"}
                        </Badge>
                        {joined > 0 && (
                          <Badge tone="blue">
                            You&apos;re in {joined} slot{joined > 1 ? "s" : ""}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <ChevronRightIcon className="shrink-0 text-slate-400" />
                  </Link>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
