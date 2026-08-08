import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayKL } from "@/lib/time";
import { SubHeader } from "@/components/AppHeader";
import { Card, SectionTitle } from "@/components/ui";
import {
  BuildingIcon,
  CalendarIcon,
  ChevronRightIcon,
  EventIcon,
  MapPinIcon,
  RosterIcon,
  UsersIcon,
} from "@/components/icons";

export const metadata = { title: "Admin · Skyline" };

export default async function AdminPage() {
  await requireAdmin();
  const today = todayKL();

  const [projects, galleries, agents, unclaimed, upcoming, events] =
    await Promise.all([
      prisma.project.count({ where: { isActive: true } }),
      prisma.gallery.count({ where: { isActive: true } }),
      prisma.user.count({ where: { isActive: true, role: "AGENT" } }),
      prisma.dutyShift.count({
        where: { agentId: null, status: "OPEN", date: { gte: today } },
      }),
      prisma.appointment.count({
        where: { date: { gte: today }, status: "UPCOMING" },
      }),
      prisma.event.count({ where: { isActive: true, endDate: { gte: today } } }),
    ]);

  return (
    <>
      <SubHeader title="Admin" backHref="/" />

      <div className="space-y-5 px-4 pt-4">
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Projects" value={projects} />
          <Stat label="Galleries" value={galleries} />
          <Stat label="Agents" value={agents} />
          <Stat label="Open shifts" value={unclaimed} tone="amber" />
          <Stat label="Bookings" value={upcoming} tone="blue" />
          <Stat label="Events" value={events} tone="orange" />
        </div>

        <section>
          <SectionTitle>Manage</SectionTitle>
          <Card className="divide-y divide-slate-100">
            <AdminLink
              href="/admin/projects"
              icon={<BuildingIcon width={20} height={20} />}
              title="Projects"
              description="Add and archive property projects"
            />
            <AdminLink
              href="/admin/galleries"
              icon={<MapPinIcon width={20} height={20} />}
              title="Sales galleries"
              description="Opening hours and viewing capacity"
            />
            <AdminLink
              href="/admin/agents"
              icon={<UsersIcon width={20} height={20} />}
              title="Agents"
              description="Accounts, phone numbers and access"
            />
          </Card>
        </section>

        <section>
          <SectionTitle>Shortcuts</SectionTitle>
          <Card className="divide-y divide-slate-100">
            <AdminLink
              href="/roster/new"
              icon={<RosterIcon width={20} height={20} />}
              title="Create duty shifts"
              description="Bulk-create a roster over a date range"
            />
            <AdminLink
              href="/events/new"
              icon={<EventIcon width={20} height={20} />}
              title="Create an event"
              description="Mall fair or roadshow with agent slots"
            />
            <AdminLink
              href="/appointments"
              icon={<CalendarIcon width={20} height={20} />}
              title="All appointments"
              description="Every agent's viewings"
            />
          </Card>
        </section>
      </div>
    </>
  );
}

function Stat({
  label,
  value,
  tone = "slate",
}: {
  label: string;
  value: number;
  tone?: "slate" | "amber" | "blue" | "orange";
}) {
  const tones = {
    slate: "text-slate-900",
    amber: "text-amber-600",
    blue: "text-blue-600",
    orange: "text-orange-600",
  };
  return (
    <Card className="px-3 py-3 text-center">
      <p className={`text-2xl font-bold tabular-nums ${tones[tone]}`}>{value}</p>
      <p className="mt-0.5 text-xs text-slate-500">{label}</p>
    </Card>
  );
}

function AdminLink({
  href,
  icon,
  title,
  description,
}: {
  href: "/admin/projects" | "/admin/galleries" | "/admin/agents" | "/roster/new" | "/events/new" | "/appointments";
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3.5">
      <span className="text-slate-400">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-900">{title}</p>
        <p className="truncate text-xs text-slate-500">{description}</p>
      </div>
      <ChevronRightIcon className="shrink-0 text-slate-400" />
    </Link>
  );
}
