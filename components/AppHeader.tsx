import Link from "next/link";
import { logout } from "@/app/actions/auth";
import type { SessionUser } from "@/lib/auth";
import { Avatar, Badge } from "@/components/ui";
import { LogOutIcon, SettingsIcon } from "@/components/icons";

export function AppHeader({ user }: { user: SessionUser }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
        <Avatar name={user.name} tone={user.role === "ADMIN" ? "amber" : "blue"} />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">
            {user.name}
          </p>
          <p className="truncate text-xs text-slate-500">
            {user.role === "ADMIN" ? "Administrator" : "Sales agent"}
          </p>
        </div>

        {user.role === "ADMIN" && (
          <Link
            href="/admin"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Admin settings"
          >
            <SettingsIcon width={20} height={20} />
          </Link>
        )}

        <form action={logout}>
          <button
            type="submit"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Sign out"
          >
            <LogOutIcon width={20} height={20} />
          </button>
        </form>
      </div>
    </header>
  );
}

/** Compact header for sub-pages, with a back link instead of the profile row. */
export function SubHeader({
  title,
  backHref,
  action,
}: {
  title: string;
  backHref: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-2">
        <Link
          href={backHref}
          className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100"
          aria-label="Back"
        >
          <svg
            width={20}
            height={20}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="m15 5-7 7 7 7" />
          </svg>
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold text-slate-900">
          {title}
        </h1>
        {action}
      </div>
    </header>
  );
}

export function RoleBadge({ role }: { role: string }) {
  return (
    <Badge tone={role === "ADMIN" ? "amber" : "blue"}>
      {role === "ADMIN" ? "Admin" : "Agent"}
    </Badge>
  );
}
