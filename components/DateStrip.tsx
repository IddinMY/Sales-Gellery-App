import Link from "next/link";
import { addDays, dayName, dayNumber, isWeekend } from "@/lib/time";
import { cn } from "@/components/ui";

/**
 * Horizontal scrolling day picker. Server-rendered links so tapping a day is a
 * normal navigation and the whole page re-renders from the query string.
 */
export function DateStrip({
  selected,
  today,
  days = 14,
  startOffset = 0,
  hrefFor,
  markers = {},
}: {
  selected: string;
  today: string;
  days?: number;
  startOffset?: number;
  hrefFor: (date: string) => string;
  /** date -> dot colour, e.g. for days that have shifts assigned to you. */
  markers?: Record<string, "green" | "amber" | "blue">;
}) {
  const dates = Array.from({ length: days }, (_, index) =>
    addDays(today, startOffset + index),
  );

  const markerColors = {
    green: "bg-green-500",
    amber: "bg-amber-500",
    blue: "bg-blue-500",
  };

  return (
    <div className="no-scrollbar -mx-4 overflow-x-auto px-4">
      <div className="flex gap-1.5 pb-1">
        {dates.map((date) => {
          const active = date === selected;
          return (
            <Link
              key={date}
              href={hrefFor(date)}
              aria-current={active ? "date" : undefined}
              className={cn(
                "flex w-12 shrink-0 flex-col items-center gap-0.5 rounded-xl py-2 text-xs transition-colors",
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : isWeekend(date)
                    ? "bg-white text-slate-400 ring-1 ring-slate-200 ring-inset hover:bg-slate-50"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 ring-inset hover:bg-slate-50",
              )}
            >
              <span className={active ? "text-blue-100" : "text-slate-400"}>
                {dayName(date)}
              </span>
              <span
                className={cn(
                  "text-base font-semibold",
                  active ? "text-white" : "text-slate-900",
                )}
              >
                {dayNumber(date)}
              </span>
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  markers[date]
                    ? active
                      ? "bg-white"
                      : markerColors[markers[date]]
                    : "bg-transparent",
                )}
              />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
