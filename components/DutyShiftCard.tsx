import Link from "next/link";
import { checkIn, checkOut } from "@/app/actions/duty";
import { shiftTypeLabel } from "@/lib/duty";
import { formatTimeRange, relativeDate } from "@/lib/time";
import { AccentBar, Badge, Button, Card } from "@/components/ui";
import { CheckIcon, ClockIcon, MapPinIcon, SwapIcon } from "@/components/icons";

export type DutyShiftCardData = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  type: string;
  status: string;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  gallery: { id: string; name: string; project: { code: string } };
};

/**
 * A shift belonging to the signed-in agent, with the open/close controls when
 * the shift is today.
 */
export function DutyShiftCard({
  shift,
  today,
  showSwapLink = true,
}: {
  shift: DutyShiftCardData;
  today: string;
  showSwapLink?: boolean;
}) {
  const isToday = shift.date === today;
  const open = !!shift.checkedInAt && !shift.checkedOutAt;
  const done = !!shift.checkedOutAt;

  return (
    <Card className="relative overflow-hidden">
      <AccentBar tone={open ? "green" : done ? "gray" : "blue"} />
      <div className="py-3 pr-3 pl-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">
              {shift.gallery.name}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {shift.gallery.project.code} · {shiftTypeLabel(shift.type)} duty
            </p>
          </div>
          {open ? (
            <Badge tone="green">Gallery open</Badge>
          ) : done ? (
            <Badge tone="gray">Closed</Badge>
          ) : (
            <Badge tone="blue">{relativeDate(shift.date, today)}</Badge>
          )}
        </div>

        <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
          <ClockIcon width={15} height={15} className="text-slate-400" />
          {relativeDate(shift.date, today)},{" "}
          {formatTimeRange(shift.startTime, shift.endTime)}
        </p>

        {isToday && (
          <div className="mt-3 flex gap-2">
            {!shift.checkedInAt && (
              <form action={checkIn} className="flex-1">
                <input type="hidden" name="shiftId" value={shift.id} />
                <Button type="submit" variant="success" size="sm" className="w-full">
                  <CheckIcon width={16} height={16} />
                  I&apos;ve opened the gallery
                </Button>
              </form>
            )}
            {open && (
              <form action={checkOut} className="flex-1">
                <input type="hidden" name="shiftId" value={shift.id} />
                <Button type="submit" variant="secondary" size="sm" className="w-full">
                  I&apos;ve closed the gallery
                </Button>
              </form>
            )}
            {done && (
              <p className="text-xs text-slate-500">
                Opened {shift.checkedInAt} · closed {shift.checkedOutAt}
              </p>
            )}
          </div>
        )}

        {showSwapLink && !isToday && shift.date >= today && (
          <div className="mt-3 flex gap-3 text-sm">
            <Link
              href={`/roster/swaps/new?shiftId=${shift.id}`}
              className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:text-blue-700"
            >
              <SwapIcon width={16} height={16} />
              Ask someone to swap
            </Link>
            <Link
              href={`/appointments/calendar?galleryId=${shift.gallery.id}&date=${shift.date}`}
              className="inline-flex items-center gap-1.5 font-medium text-slate-500 hover:text-slate-700"
            >
              <MapPinIcon width={16} height={16} />
              That day
            </Link>
          </div>
        )}
      </div>
    </Card>
  );
}
