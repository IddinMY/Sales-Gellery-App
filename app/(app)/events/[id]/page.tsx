import { notFound } from "next/navigation";
import {
  deleteEvent,
  leaveSlot,
  removeSignup,
  signUpForSlot,
} from "@/app/actions/events";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatPhone, whatsappLink } from "@/lib/phone";
import {
  formatDate,
  formatDateLong,
  formatTimeRange,
  relativeDate,
  todayKL,
} from "@/lib/time";
import { SubHeader } from "@/components/AppHeader";
import {
  AccentBar,
  Alert,
  Badge,
  Button,
  Card,
  SectionTitle,
  cn,
} from "@/components/ui";
import {
  CheckIcon,
  MapPinIcon,
  UsersIcon,
  WhatsAppIcon,
  XIcon,
} from "@/components/icons";

export const metadata = { title: "Event · Skyline" };

export default async function EventDetailPage({
  params,
  searchParams,
}: PageProps<"/events/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const today = todayKL();

  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      slots: {
        include: {
          signups: {
            include: {
              agent: { select: { id: true, name: true, phone: true } },
            },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
      },
    },
  });

  if (!event) notFound();

  const byDate = new Map<string, typeof event.slots>();
  for (const slot of event.slots) {
    const bucket = byDate.get(slot.date) ?? [];
    bucket.push(slot);
    byDate.set(slot.date, bucket);
  }

  const totalCapacity = event.slots.reduce((t, s) => t + s.capacity, 0);
  const totalTaken = event.slots.reduce((t, s) => t + s.signups.length, 0);

  return (
    <>
      <SubHeader title="Event" backHref="/events" />

      <div className="space-y-4 px-4 pt-4">
        {query.error === "full" && (
          <Alert tone="amber">
            That slot filled up just before your tap went through. Pick another
            one.
          </Alert>
        )}

        <Card className="relative overflow-hidden">
          <AccentBar tone="orange" />
          <div className="py-4 pr-4 pl-5">
            <h2 className="text-xl font-bold text-slate-900">{event.name}</h2>
            <p className="mt-1.5 flex items-start gap-1.5 text-sm text-slate-600">
              <MapPinIcon
                width={16}
                height={16}
                className="mt-0.5 shrink-0 text-slate-400"
              />
              {event.location}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {formatDateLong(event.startDate)}
              {event.endDate !== event.startDate &&
                ` – ${formatDateLong(event.endDate)}`}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone={totalTaken < totalCapacity ? "green" : "gray"}>
                <UsersIcon width={12} height={12} />
                {totalTaken}/{totalCapacity} agent slots filled
              </Badge>
              {!event.isActive && <Badge tone="gray">Inactive</Badge>}
            </div>
            {event.description && (
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-700">
                {event.description}
              </p>
            )}
          </div>
        </Card>

        {[...byDate.entries()].map(([date, slots]) => (
          <section key={date}>
            <SectionTitle>
              {formatDate(date)}
              {date === today && (
                <span className="ml-2 text-orange-600">Today</span>
              )}
            </SectionTitle>

            <div className="space-y-2">
              {slots.map((slot) => {
                const mine = slot.signups.find(
                  (signup) => signup.agentId === user.id,
                );
                const remaining = slot.capacity - slot.signups.length;
                const full = remaining <= 0;
                const past = date < today;

                return (
                  <Card key={slot.id} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {formatTimeRange(slot.startTime, slot.endTime)}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {slot.signups.length} of {slot.capacity} agents
                          {remaining > 0 && (
                            <span className="ml-1 font-medium text-green-700">
                              · {remaining} left
                            </span>
                          )}
                        </p>
                      </div>
                      <Badge tone={full ? "gray" : mine ? "blue" : "green"}>
                        {full ? "Full" : mine ? "You're in" : "Slots open"}
                      </Badge>
                    </div>

                    {/* Capacity meter */}
                    <div className="mt-2.5 flex gap-1">
                      {Array.from({ length: slot.capacity }, (_, index) => (
                        <span
                          key={index}
                          className={cn(
                            "h-1.5 flex-1 rounded-full",
                            index < slot.signups.length
                              ? "bg-orange-500"
                              : "bg-slate-200",
                          )}
                        />
                      ))}
                    </div>

                    {slot.signups.length > 0 && (
                      <ul className="mt-3 space-y-1.5">
                        {slot.signups.map((signup) => (
                          <li
                            key={signup.id}
                            className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm text-slate-800">
                                {signup.agent.name}
                                {signup.agent.id === user.id && (
                                  <span className="ml-1.5 text-xs text-slate-400">
                                    (you)
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-slate-500">
                                {formatPhone(signup.agent.phone)}
                              </p>
                            </div>
                            {signup.agent.id !== user.id && (
                              <a
                                href={whatsappLink(
                                  signup.agent.phone,
                                  `Hi ${signup.agent.name.split(" ")[0]}, ${user.name} here about ${event.name} on ${relativeDate(date, today)}.`,
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-600 text-white transition-colors hover:bg-green-700"
                                aria-label={`WhatsApp ${signup.agent.name}`}
                              >
                                <WhatsAppIcon width={16} height={16} />
                              </a>
                            )}
                            {user.role === "ADMIN" &&
                              signup.agent.id !== user.id && (
                                <form action={removeSignup}>
                                  <input
                                    type="hidden"
                                    name="signupId"
                                    value={signup.id}
                                  />
                                  <button
                                    type="submit"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                                    aria-label={`Remove ${signup.agent.name}`}
                                  >
                                    <XIcon width={16} height={16} />
                                  </button>
                                </form>
                              )}
                          </li>
                        ))}
                      </ul>
                    )}

                    {!past && (
                      <div className="mt-3">
                        {mine ? (
                          <form action={leaveSlot}>
                            <input type="hidden" name="slotId" value={slot.id} />
                            <Button
                              type="submit"
                              variant="danger"
                              size="sm"
                              className="w-full"
                            >
                              Cancel my sign-up
                            </Button>
                          </form>
                        ) : (
                          <form action={signUpForSlot}>
                            <input type="hidden" name="slotId" value={slot.id} />
                            <Button
                              type="submit"
                              variant={full ? "secondary" : "primary"}
                              size="sm"
                              className="w-full"
                              disabled={full}
                            >
                              <CheckIcon width={16} height={16} />
                              {full ? "Slot full" : "Sign up"}
                            </Button>
                          </form>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </section>
        ))}

        {user.role === "ADMIN" && (
          <form action={deleteEvent} className="pt-2">
            <input type="hidden" name="eventId" value={event.id} />
            <Button type="submit" variant="danger" className="w-full">
              Delete this event
            </Button>
          </form>
        )}
      </div>
    </>
  );
}
