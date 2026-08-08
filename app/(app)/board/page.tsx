import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { computeGalleryStatus, shiftTypeLabel } from "@/lib/duty";
import { formatPhone, telLink, whatsappLink } from "@/lib/phone";
import { formatTime, formatTimeRange, nowTimeKL, todayKL } from "@/lib/time";
import { AutoRefresh } from "@/components/AutoRefresh";
import {
  AccentBar,
  Badge,
  Card,
  Dot,
  EmptyState,
  SectionTitle,
} from "@/components/ui";
import {
  AlertIcon,
  ClockIcon,
  EventIcon,
  MapPinIcon,
  PhoneIcon,
  WhatsAppIcon,
} from "@/components/icons";

export const metadata = { title: "Who's on duty now · Skyline" };

// The board is a live view — never serve it from the route cache.
export const dynamic = "force-dynamic";

export default async function BoardPage() {
  const user = await requireUser();
  const today = todayKL();
  const now = nowTimeKL();

  const [projects, eventSignups] = await Promise.all([
    prisma.project.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        code: true,
        galleries: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            address: true,
            openTime: true,
            closeTime: true,
            dutyShifts: {
              where: { date: today },
              select: {
                id: true,
                date: true,
                startTime: true,
                endTime: true,
                type: true,
                status: true,
                checkedInAt: true,
                checkedOutAt: true,
                agent: { select: { id: true, name: true, phone: true } },
              },
            },
          },
          orderBy: { name: "asc" },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.eventSignup.findMany({
      where: { slot: { date: today } },
      include: {
        agent: { select: { id: true, name: true, phone: true } },
        slot: {
          include: {
            event: { select: { id: true, name: true, location: true } },
          },
        },
      },
      orderBy: [{ slot: { startTime: "asc" } }],
    }),
  ]);

  const galleryCount = projects.reduce(
    (total, project) => total + project.galleries.length,
    0,
  );
  const openCount = projects.reduce(
    (total, project) =>
      total +
      project.galleries.filter(
        (gallery) =>
          computeGalleryStatus(gallery.dutyShifts, now).state === "OPEN",
      ).length,
    0,
  );

  // Group today's event signups by event, then by slot.
  const eventGroups = new Map<
    string,
    {
      id: string;
      name: string;
      location: string;
      slots: Map<
        string,
        {
          startTime: string;
          endTime: string;
          agents: { id: string; name: string; phone: string }[];
        }
      >;
    }
  >();
  for (const signup of eventSignups) {
    const event = signup.slot.event;
    const group =
      eventGroups.get(event.id) ??
      { ...event, slots: new Map() };
    const slot =
      group.slots.get(signup.slotId) ?? {
        startTime: signup.slot.startTime,
        endTime: signup.slot.endTime,
        agents: [],
      };
    slot.agents.push(signup.agent);
    group.slots.set(signup.slotId, slot);
    eventGroups.set(event.id, group);
  }

  return (
    <>
      <div className="flex items-start justify-between gap-3 px-4 pt-5 pb-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            On duty now
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {openCount} of {galleryCount} galleries open · {formatTime(now)}
          </p>
        </div>
        <AutoRefresh seconds={60} />
      </div>

      <div className="space-y-6 px-4">
        <p className="rounded-xl bg-blue-50 px-3 py-2.5 text-sm text-blue-900 ring-1 ring-blue-600/15 ring-inset">
          Got a walk-in near another gallery? Check who&apos;s there and
          WhatsApp them to hand the client over.
        </p>

        {projects.length === 0 && (
          <EmptyState
            title="No projects yet"
            description="An admin needs to add projects and galleries first."
          />
        )}

        {projects.map((project) => (
          <section key={project.id}>
            <SectionTitle>
              {project.name}
              <span className="ml-1.5 font-normal text-slate-400">
                {project.code}
              </span>
            </SectionTitle>

            <div className="space-y-2">
              {project.galleries.length === 0 && (
                <Card className="p-4 text-sm text-slate-500">
                  No galleries under this project yet.
                </Card>
              )}

              {project.galleries.map((gallery) => {
                const status = computeGalleryStatus(gallery.dutyShifts, now);

                return (
                  <Card key={gallery.id} className="relative overflow-hidden">
                    <AccentBar tone={status.tone} />
                    <div className="py-3 pr-3 pl-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {gallery.name}
                          </p>
                          <p className="mt-0.5 flex items-start gap-1 text-xs text-slate-500">
                            <MapPinIcon
                              width={13}
                              height={13}
                              className="mt-0.5 shrink-0 text-slate-400"
                            />
                            <span className="line-clamp-1">{gallery.address}</span>
                          </p>
                        </div>
                        <Badge tone={status.tone} className="px-2.5 py-1">
                          <Dot
                            tone={status.tone}
                            pulse={status.state === "OPEN"}
                          />
                          {status.label}
                        </Badge>
                      </div>

                      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                        <ClockIcon
                          width={13}
                          height={13}
                          className="shrink-0 text-slate-400"
                        />
                        {status.detail}
                        {status.confirmed && status.state === "OPEN" && (
                          <span className="font-medium text-green-700">
                            · confirmed
                          </span>
                        )}
                      </p>

                      {/* Duty agents — the point of the whole page. */}
                      {status.onDutyNow.length > 0 ? (
                        <ul className="mt-3 space-y-2">
                          {status.onDutyNow.map((shift) => (
                            <li
                              key={shift.id}
                              className="flex items-center gap-2 rounded-xl bg-slate-50 p-2"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-slate-900">
                                  {shift.agent!.name}
                                  {shift.agent!.id === user.id && (
                                    <span className="ml-1.5 text-xs font-normal text-slate-400">
                                      (you)
                                    </span>
                                  )}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {formatPhone(shift.agent!.phone)} ·{" "}
                                  {shiftTypeLabel(shift.type)}{" "}
                                  {formatTimeRange(shift.startTime, shift.endTime)}
                                </p>
                              </div>
                              {shift.agent!.id !== user.id && (
                                <div className="flex shrink-0 gap-1.5">
                                  <a
                                    href={whatsappLink(
                                      shift.agent!.phone,
                                      `Hi ${shift.agent!.name.split(" ")[0]}, ${user.name} here. I have a walk-in client near ${gallery.name} — are you free to receive them?`,
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-green-600 text-white transition-colors hover:bg-green-700"
                                    aria-label={`WhatsApp ${shift.agent!.name}`}
                                  >
                                    <WhatsAppIcon width={18} height={18} />
                                  </a>
                                  <a
                                    href={telLink(shift.agent!.phone)}
                                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-slate-600 ring-1 ring-slate-300 ring-inset transition-colors hover:bg-slate-50"
                                    aria-label={`Call ${shift.agent!.name}`}
                                  >
                                    <PhoneIcon width={17} height={17} />
                                  </a>
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        status.state === "UNSTAFFED" && (
                          <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800 ring-1 ring-amber-600/20 ring-inset">
                            <AlertIcon
                              width={15}
                              height={15}
                              className="mt-px shrink-0"
                            />
                            <span>
                              Nobody is covering this gallery right now.{" "}
                              <Link
                                href={`/roster?galleryId=${gallery.id}`}
                                className="font-semibold underline"
                              >
                                Open the roster
                              </Link>
                            </span>
                          </div>
                        )
                      )}

                      {/* Later shifts today, for context. */}
                      {status.allToday.length > status.onDutyNow.length && (
                        <p className="mt-2 text-xs text-slate-400">
                          Today:{" "}
                          {status.allToday
                            .map(
                              (shift) =>
                                `${formatTime(shift.startTime)} ${
                                  shift.agent
                                    ? shift.agent.name.split(" ")[0]
                                    : "unclaimed"
                                }`,
                            )
                            .join(" · ")}
                        </p>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        ))}

        {/* Events today ---------------------------------------------------- */}
        <section>
          <SectionTitle>At events today</SectionTitle>
          {eventGroups.size === 0 ? (
            <EmptyState
              icon={<EventIcon width={32} height={32} />}
              title="No events today"
              description="Mall fairs and roadshows running today will show here."
            />
          ) : (
            <div className="space-y-2">
              {[...eventGroups.values()].map((event) => (
                <Card key={event.id} className="relative overflow-hidden">
                  <AccentBar tone="orange" />
                  <div className="py-3 pr-3 pl-4">
                    <Link href={`/events/${event.id}`}>
                      <p className="font-semibold text-slate-900">
                        {event.name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                        <MapPinIcon
                          width={13}
                          height={13}
                          className="shrink-0 text-slate-400"
                        />
                        {event.location}
                      </p>
                    </Link>

                    <ul className="mt-3 space-y-2">
                      {[...event.slots.values()]
                        .sort((a, b) => a.startTime.localeCompare(b.startTime))
                        .map((slot) => {
                          const live =
                            now >= slot.startTime && now < slot.endTime;
                          return (
                            <li
                              key={slot.startTime}
                              className="rounded-xl bg-slate-50 p-2"
                            >
                              <div className="flex items-center gap-2">
                                <Badge tone={live ? "orange" : "gray"}>
                                  {live && <Dot tone="orange" pulse />}
                                  {formatTimeRange(slot.startTime, slot.endTime)}
                                </Badge>
                                {live && (
                                  <span className="text-xs font-medium text-orange-700">
                                    on now
                                  </span>
                                )}
                              </div>
                              <ul className="mt-2 space-y-1.5">
                                {slot.agents.map((agent) => (
                                  <li
                                    key={agent.id}
                                    className="flex items-center gap-2"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-sm text-slate-800">
                                        {agent.name}
                                        {agent.id === user.id && (
                                          <span className="ml-1.5 text-xs text-slate-400">
                                            (you)
                                          </span>
                                        )}
                                      </p>
                                      <p className="text-xs text-slate-500">
                                        {formatPhone(agent.phone)}
                                      </p>
                                    </div>
                                    {agent.id !== user.id && (
                                      <a
                                        href={whatsappLink(
                                          agent.phone,
                                          `Hi ${agent.name.split(" ")[0]}, ${user.name} here. Are you at ${event.name} now?`,
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-600 text-white transition-colors hover:bg-green-700"
                                        aria-label={`WhatsApp ${agent.name}`}
                                      >
                                        <WhatsAppIcon width={16} height={16} />
                                      </a>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </li>
                          );
                        })}
                    </ul>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
