import { cancelSwap, respondToSwap } from "@/app/actions/duty";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { shiftTypeLabel } from "@/lib/duty";
import { formatTimeRange, relativeDate, todayKL } from "@/lib/time";
import { SubHeader } from "@/components/AppHeader";
import {
  AccentBar,
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  SectionTitle,
} from "@/components/ui";
import { CheckIcon, SwapIcon, XIcon } from "@/components/icons";

export const metadata = { title: "Duty swaps · Skyline" };

const SWAP_INCLUDE = {
  shift: {
    include: {
      gallery: { select: { name: true, project: { select: { code: true } } } },
    },
  },
  fromAgent: { select: { id: true, name: true } },
  toAgent: { select: { id: true, name: true } },
} as const;

export default async function SwapsPage({
  searchParams,
}: PageProps<"/roster/swaps">) {
  const user = await requireUser();
  const params = await searchParams;
  const today = todayKL();

  const [incoming, outgoing, history] = await Promise.all([
    prisma.swapRequest.findMany({
      where: { toAgentId: user.id, status: "PENDING" },
      include: SWAP_INCLUDE,
      orderBy: { createdAt: "desc" },
    }),
    prisma.swapRequest.findMany({
      where: { fromAgentId: user.id, status: "PENDING" },
      include: SWAP_INCLUDE,
      orderBy: { createdAt: "desc" },
    }),
    prisma.swapRequest.findMany({
      where: {
        OR: [{ toAgentId: user.id }, { fromAgentId: user.id }],
        status: { not: "PENDING" },
      },
      include: SWAP_INCLUDE,
      orderBy: { respondedAt: "desc" },
      take: 10,
    }),
  ]);

  return (
    <>
      <SubHeader title="Duty swaps" backHref="/roster" />

      <div className="space-y-6 px-4 pt-4">
        {params.sent === "1" && (
          <Alert tone="green">
            Swap request sent. It only takes effect once the other agent
            accepts.
          </Alert>
        )}
        {params.error === "stale" && (
          <Alert tone="amber">
            That duty had already changed hands, so the request was cancelled.
          </Alert>
        )}

        <section>
          <SectionTitle>Waiting for your answer</SectionTitle>
          {incoming.length === 0 ? (
            <EmptyState
              icon={<SwapIcon width={32} height={32} />}
              title="Nothing to respond to"
              description="When a colleague asks you to take their duty, it shows up here."
            />
          ) : (
            <div className="space-y-2">
              {incoming.map((swap) => (
                <Card key={swap.id} className="relative overflow-hidden">
                  <AccentBar tone="amber" />
                  <div className="py-3 pr-3 pl-4">
                    <p className="text-sm">
                      <span className="font-semibold text-slate-900">
                        {swap.fromAgent.name}
                      </span>
                      <span className="text-slate-600">
                        {" "}
                        wants you to take their duty
                      </span>
                    </p>
                    <p className="mt-1.5 text-sm text-slate-700">
                      {swap.shift.gallery.name}
                      <span className="text-slate-400">
                        {" "}
                        · {swap.shift.gallery.project.code}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {relativeDate(swap.shift.date, today)} ·{" "}
                      {shiftTypeLabel(swap.shift.type)}{" "}
                      {formatTimeRange(swap.shift.startTime, swap.shift.endTime)}
                    </p>
                    {swap.message && (
                      <p className="mt-2 rounded-xl bg-slate-50 p-2.5 text-sm text-slate-700 italic">
                        “{swap.message}”
                      </p>
                    )}

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <form action={respondToSwap}>
                        <input type="hidden" name="swapId" value={swap.id} />
                        <input type="hidden" name="decision" value="accept" />
                        <Button
                          type="submit"
                          variant="success"
                          size="sm"
                          className="w-full"
                        >
                          <CheckIcon width={16} height={16} />
                          Accept
                        </Button>
                      </form>
                      <form action={respondToSwap}>
                        <input type="hidden" name="swapId" value={swap.id} />
                        <input type="hidden" name="decision" value="decline" />
                        <Button
                          type="submit"
                          variant="secondary"
                          size="sm"
                          className="w-full"
                        >
                          <XIcon width={16} height={16} />
                          Decline
                        </Button>
                      </form>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section>
          <SectionTitle>Your requests</SectionTitle>
          {outgoing.length === 0 ? (
            <p className="px-1 text-sm text-slate-500">
              You have no pending requests.
            </p>
          ) : (
            <div className="space-y-2">
              {outgoing.map((swap) => (
                <Card key={swap.id} className="relative overflow-hidden">
                  <AccentBar tone="blue" />
                  <div className="py-3 pr-3 pl-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm text-slate-700">
                        Asked{" "}
                        <span className="font-semibold text-slate-900">
                          {swap.toAgent.name}
                        </span>{" "}
                        to cover
                      </p>
                      <Badge tone="blue">Pending</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {swap.shift.gallery.name} ·{" "}
                      {relativeDate(swap.shift.date, today)} ·{" "}
                      {formatTimeRange(swap.shift.startTime, swap.shift.endTime)}
                    </p>
                    <form action={cancelSwap} className="mt-3">
                      <input type="hidden" name="swapId" value={swap.id} />
                      <Button type="submit" variant="danger" size="sm">
                        Cancel request
                      </Button>
                    </form>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        {history.length > 0 && (
          <section>
            <SectionTitle>Recent</SectionTitle>
            <Card className="divide-y divide-slate-100">
              {history.map((swap) => {
                const tone =
                  swap.status === "ACCEPTED"
                    ? "green"
                    : swap.status === "DECLINED"
                      ? "red"
                      : "gray";
                const mine = swap.fromAgentId === user.id;
                return (
                  <div
                    key={swap.id}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-slate-700">
                        {mine
                          ? `You asked ${swap.toAgent.name}`
                          : `${swap.fromAgent.name} asked you`}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {swap.shift.gallery.name} ·{" "}
                        {relativeDate(swap.shift.date, today)}
                      </p>
                    </div>
                    <Badge tone={tone}>
                      {swap.status.charAt(0) +
                        swap.status.slice(1).toLowerCase()}
                    </Badge>
                  </div>
                );
              })}
            </Card>
          </section>
        )}
      </div>
    </>
  );
}
