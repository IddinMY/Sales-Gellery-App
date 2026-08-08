"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BoardIcon,
  CalendarIcon,
  EventIcon,
  HomeIcon,
  RosterIcon,
} from "@/components/icons";
import { cn } from "@/components/ui";

const TABS = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/appointments", label: "Bookings", Icon: CalendarIcon },
  { href: "/roster", label: "Roster", Icon: RosterIcon },
  { href: "/events", label: "Events", Icon: EventIcon },
  { href: "/board", label: "Board", Icon: BoardIcon },
] as const;

export function BottomNav({ pendingSwaps = 0 }: { pendingSwaps?: number }) {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur">
      <ul className="mx-auto flex max-w-2xl">
        {TABS.map(({ href, label, Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          const badge = href === "/roster" ? pendingSwaps : 0;

          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  active
                    ? "text-blue-600"
                    : "text-slate-500 hover:text-slate-700",
                )}
              >
                <span className="relative">
                  <Icon width={22} height={22} />
                  {badge > 0 && (
                    <span className="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                      {badge}
                    </span>
                  )}
                </span>
                {label}
                {active && (
                  <span className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-blue-600" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
