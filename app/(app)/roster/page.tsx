import Link from "next/link";
import { assignShift, claimShift, releaseShift } from "@/app/actions/duty";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { shiftTypeLabel } from "@/lib/duty";
import {
  addDays,
  formatTimeRange,
  relativeDate,
  todayKL,
} from "@/lib/time";
import { DateStrip } from "@/components/DateStrip";
import { DutyShiftCard } from "@/components/DutyShiftCard";
import { SegmentedNav } from "@/components/SegmentedNav";
import {
  AccentBar,
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  LinkButton,
  SectionTitle,
} from "@/components/ui";
import { PlusIcon, RosterIcon, SwapIcon } from "@/components/icons";
import { AssignSelect } from "./AssignSelect";

export const metadata = { title: "Duty roster · Skyline" };

type Tab = "day" | "open" | "mine";

export default async function RosterPage({
  searchParams,
}: PageProps<"/roster">) {
  const user = await requireUser();
  const params = await searchParams;
  const today = todayKL();

  const tab: Tab =
    params.tab === "open" ? "open" : params.tab === "mine" ? "mine" : "day";
  const date =
    typeof params.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : today;

  const [galleries, pendingSwaps, openCount, agents] = await Promise.all([
    prisma.gallery.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        project: { select: { code: true, name: true } },
      },
      orderBy: [{ project: { name: "asc" } }, { name: "asc" }],
    }),
    prisma.swapRequest.count({
      where: { toAgentId: user.id, status: "PENDING" },
    }),
    prisma.dutyShift.count({
      where: { status: "OPEN", agentId: null, date: { gte: today } },
    }),
    user.role === "ADMIN"
      ? prisma.user.findMany({
          where: { isActive: true, role: "AGENT" },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const galleryFilter =
    typeof params.galleryId === "string" && params.galleryId
      ? { galleryId: params.galleryId }
      : {};

  return (
    <>
      <div className="flex items-start justify-between gap-3 px-4 pt-5 pb-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Duty roster
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Who opens and closes each gallery
          </p>
        </div>
        {user.role === "ADMIN" && (
          <LinkButton href="/roster/new" size="sm">
            <PlusIcon width={16} height={16} />
            Shifts
          </LinkButton>
        )}
      </div>

      <div className="space-y-4 px-4">
        {params.error === "claimed" && (
          <Alert tone="amber">
            Someone else claimed that shift first. Here&apos;s the latest roster.
          </Alert>
        )}
        {typeof params.created === "string" && (
          <Alert tone="green">Created {params.created} duty shifts.</Alert>
        )}

        <Link href="/roster/swaps" className="block">
          <Card className="relative overflow-hidden">
            <AccentBar tone={pendingSwaps > 0 ? "amber" : "gray"} />
            <div className="flex items-center gap-3 py-3 pr-3 pl-4">
              <SwapIcon
                width={20}
                height={20}
                className={pendingSwaps > 0 ? "text-amber-600" : "text-slate-400"}
              />
              <p className="flex-1 text-sm font-medium text-slate-800">
                Swap requests
              </p>
              {pendingSwaps > 0 && <Badge tone="amber">{pendingSwaps} new</Badge>}
            </div>
          </Card>
        </Link>

        <SegmentedNav
          options={[
            { href: "/roster", label: "By day", active: tab === "day" },
            {
              href: "/roster?tab=open",
              label: "Open",
              active: tab === "open",
              count: openCount,
            },
            { href: "/roster?tab=mine", label: "Mine", active: tab === "mine" },
          ]}
        />

        {tab === "day" && (
          <DayView
            date={date}
            today={today}
            galleries={galleries}
            userId={user.id}
            isAdmin={user.role === "ADMIN"}
            agents={agents}
            galleryFilter={galleryFilter}
            selectedGalleryId={
              typeof params.galleryId === "string" ? params.galleryId : ""
            }
          />
        )}

        {tab === "open" && <OpenShiftsView today={today} />}

        {tab === "mine" && <MyShiftsView userId={user.id} today={today} />}
      </div>
    </>
  );
}

// --------------------------------------------------------------- day view

async function DayView({
  date,
  today,
  galleries,
  userId,
  isAdmin,
  agents,
  galleryFilter,
  selectedGalleryId,
}: {
  date: string;
  today: string;
  galleries: { id: string; name: string; project: { code: string; name: string } }[];
  userId: string;
  isAdmin: boolean;
  agents: { id: string; name: string }[];
  galleryFilter: { galleryId?: string };
  selectedGalleryId: string;
}) {
  const [shifts, myDates] = await Promise.all([
    prisma.dutyShift.findMany({
      where: { date, status: { not: "CANCELLED" }, ...galleryFilter },
      include: {
        agent: { select: { id: true, name: true, phone: true } },
        gallery: {
          select: { id: true, name: true, project: { select: { code: true } } },
        },
      },
      orderBy: [{ startTime: "asc" }],
    }),
    // Dots on the date strip for days the agent is rostered.
    prisma.dutyShift.findMany({
      where: {
        agentId: userId,
        date: { gte: today, lte: addDays(today, 21) },
        status: { not: "CANCELLED" },
      },
      select: { date: true },
      distinct: ["date"],
    }),
  ]);

  const markers: Record<string, "green"> = {};
  for (const shift of myDates) markers[shift.date] = "green";

  const byGallery = new Map<string, typeof shifts>();
  for (const shift of shifts) {
    const bucket = byGallery.get(shift.galleryId) ?? [];
    bucket.push(shift);
    byGallery.set(shift.galleryId, bucket);
  }

  const suffix = selectedGalleryId ? `&galleryId=${selectedGalleryId}` : "";

  return (
    <div className="space-y-4">
      <DateStrip
        selected={date}
        today={today}
        days={21}
        hrefFor={(d) => `/roster?date=${d}${suffix}`}
        markers={markers}
      />

      <div className="flex flex-wrap gap-1.5">
        <FilterChip href="/roster?date=" active={!selectedGalleryId} date={date}>
          All galleries
        </FilterChip>
        {galleries.map((gallery) => (
          <FilterChip
            key={gallery.id}
            href={`/roster?galleryId=${gallery.id}&date=`}
            active={selectedGalleryId === gallery.id}
            date={date}
          >
            {gallery.project.code} · {gallery.name.split(" ").slice(0, 2).join(" ")}
          </FilterChip>
        ))}
      </div>

      <SectionTitle>{relativeDate(date, today)}</SectionTitle>

      {shifts.length === 0 ? (
        <EmptyState
          icon={<RosterIcon width={32} height={32} />}
          title="No duty shifts on this day"
          description={
            isAdmin
              ? "Create shifts so agents know who opens the gallery."
              : "Nothing is rostered. Check with your admin."
          }
          action={
            isAdmin ? (
              <LinkButton href="/roster/new" size="sm">
                <PlusIcon width={16} height={16} />
                Create shifts
              </LinkButton>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {galleries
            .filter((gallery) => byGallery.has(gallery.id))
            .map((gallery) => (
              <div key={gallery.id}>
                <h3 className="mb-1.5 px-1 text-sm font-semibold text-slate-800">
                  {gallery.name}
                  <span className="ml-1.5 text-xs font-normal text-slate-400">
                    {gallery.project.code}
                  </span>
                </h3>
                <div className="space-y-2">
                  {byGallery.get(gallery.id)!.map((shift) => (
                    <Card key={shift.id} className="relative overflow-hidden">
                      <AccentBar tone={shift.agent ? "green" : "amber"} />
                      <div className="py-3 pr-3 pl-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900">
                              {shift.agent ? shift.agent.name : "Unclaimed"}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {shiftTypeLabel(shift.type)} ·{" "}
                              {formatTimeRange(shift.startTime, shift.endTime)}
                            </p>
                          </div>
                          <Badge tone={shift.agent ? "green" : "amber"}>
                            {shift.checkedOutAt
                              ? "Closed"
                              : shift.checkedInAt
                                ? "Open now"
                                : shift.agent
                                  ? "Assigned"
                                  : "Open shift"}
                          </Badge>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {!shift.agent && shift.date >= today && (
                            <form action={claimShift}>
                              <input type="hidden" name="shiftId" value={shift.id} />
                              <Button type="submit" size="sm" variant="success">
                                Claim this shift
                              </Button>
                            </form>
                          )}
                          {shift.agent?.id === userId &&
                            shift.date >= today &&
                            !shift.checkedInAt && (
                              <>
                                <LinkButton
                                  href={`/roster/swaps/new?shiftId=${shift.id}`}
                                  size="sm"
                                  variant="secondary"
                                >
                                  <SwapIcon width={15} height={15} />
                                  Swap
                                </LinkButton>
                                <form action={releaseShift}>
                                  <input
                                    type="hidden"
                                    name="shiftId"
                                    value={shift.id}
                                  />
                                  <Button type="submit" size="sm" variant="danger">
                                    Give up
                                  </Button>
                                </form>
                              </>
                            )}
                          {isAdmin && (
                            <form action={assignShift} className="flex-1">
                              <input type="hidden" name="shiftId" value={shift.id} />
                              <AssignSelect
                                agents={agents}
                                value={shift.agent?.id ?? ""}
                              />
                            </form>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

function FilterChip({
  href,
  active,
  date,
  children,
}: {
  href: string;
  active: boolean;
  date: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={`${href}${date}`}
      className={
        active
          ? "rounded-full bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
          : "rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200 ring-inset hover:bg-slate-50"
      }
    >
      {children}
    </Link>
  );
}

// ------------------------------------------------------------- open shifts

async function OpenShiftsView({ today }: { today: string }) {
  const shifts = await prisma.dutyShift.findMany({
    where: { agentId: null, status: "OPEN", date: { gte: today } },
    include: {
      gallery: {
        select: { id: true, name: true, project: { select: { code: true } } },
      },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    take: 60,
  });

  if (shifts.length === 0) {
    return (
      <EmptyState
        icon={<RosterIcon width={32} height={32} />}
        title="No open shifts"
        description="Every upcoming duty already has an agent."
      />
    );
  }

  return (
    <div className="space-y-2">
      <p className="px-1 text-xs text-slate-500">
        First come, first served — the first agent to tap gets the shift.
      </p>
      {shifts.map((shift) => (
        <Card key={shift.id} className="relative overflow-hidden">
          <AccentBar tone="amber" />
          <div className="flex items-center gap-3 py-3 pr-3 pl-4">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-900">
                {shift.gallery.name}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {shift.gallery.project.code} · {relativeDate(shift.date, today)} ·{" "}
                {shiftTypeLabel(shift.type)}{" "}
                {formatTimeRange(shift.startTime, shift.endTime)}
              </p>
            </div>
            <form action={claimShift}>
              <input type="hidden" name="shiftId" value={shift.id} />
              <Button type="submit" size="sm" variant="success">
                Claim
              </Button>
            </form>
          </div>
        </Card>
      ))}
    </div>
  );
}

// --------------------------------------------------------------- my shifts

async function MyShiftsView({
  userId,
  today,
}: {
  userId: string;
  today: string;
}) {
  const shifts = await prisma.dutyShift.findMany({
    where: {
      agentId: userId,
      status: { not: "CANCELLED" },
      date: { gte: today },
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
    take: 60,
  });

  if (shifts.length === 0) {
    return (
      <EmptyState
        icon={<RosterIcon width={32} height={32} />}
        title="You have no upcoming duties"
        description="Claim an open shift to add one."
        action={
          <LinkButton href="/roster?tab=open" size="sm" variant="secondary">
            See open shifts
          </LinkButton>
        }
      />
    );
  }

  return (
    <div className="space-y-2">
      {shifts.map((shift) => (
        <DutyShiftCard key={shift.id} shift={shift} today={today} />
      ))}
    </div>
  );
}
