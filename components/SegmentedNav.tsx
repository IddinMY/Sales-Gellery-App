import Link from "next/link";
import { cn } from "@/components/ui";

/**
 * Link-based tab switcher. Server-rendered from query params so switching
 * views needs no client JavaScript.
 */
export function SegmentedNav({
  options,
  className,
}: {
  options: { href: string; label: string; active: boolean; count?: number }[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex gap-1 rounded-xl bg-slate-200/70 p-1 text-sm font-medium",
        className,
      )}
    >
      {options.map((option) => (
        <Link
          key={option.href}
          href={option.href}
          aria-current={option.active ? "page" : undefined}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors",
            option.active
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          {option.label}
          {option.count !== undefined && option.count > 0 && (
            <span
              className={cn(
                "rounded-full px-1.5 text-xs tabular-nums",
                option.active
                  ? "bg-slate-100 text-slate-600"
                  : "bg-slate-300/70 text-slate-700",
              )}
            >
              {option.count}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
