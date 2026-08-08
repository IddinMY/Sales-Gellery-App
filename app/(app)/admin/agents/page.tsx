import { toggleUser, updateUserPhone } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatPhone } from "@/lib/phone";
import { todayKL } from "@/lib/time";
import { SubHeader } from "@/components/AppHeader";
import { Avatar, Badge, Button, Card, Input } from "@/components/ui";
import { AgentForm } from "./AgentForm";

export const metadata = { title: "Agents · Admin" };

export default async function AdminAgentsPage() {
  const admin = await requireAdmin();
  const today = todayKL();

  const users = await prisma.user.findMany({
    include: {
      _count: {
        select: {
          dutyShifts: { where: { date: { gte: today } } },
          appointments: { where: { date: { gte: today }, status: "UPCOMING" } },
        },
      },
    },
    orderBy: [{ isActive: "desc" }, { role: "asc" }, { name: "asc" }],
  });

  return (
    <>
      <SubHeader title="Agents" backHref="/admin" />

      <div className="space-y-3 px-4 pt-4">
        <AgentForm />

        <div className="space-y-2">
          {users.map((user) => (
            <Card key={user.id} className="p-4">
              <div className="flex items-start gap-3">
                <Avatar
                  name={user.name}
                  tone={
                    !user.isActive
                      ? "gray"
                      : user.role === "ADMIN"
                        ? "amber"
                        : "blue"
                  }
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 truncate font-semibold text-slate-900">
                      {user.name}
                    </p>
                    <Badge tone={user.role === "ADMIN" ? "amber" : "blue"}>
                      {user.role === "ADMIN" ? "Admin" : "Agent"}
                    </Badge>
                    {!user.isActive && <Badge tone="gray">Disabled</Badge>}
                  </div>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {user._count.dutyShifts} upcoming dut
                    {user._count.dutyShifts === 1 ? "y" : "ies"} ·{" "}
                    {user._count.appointments} booking
                    {user._count.appointments === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <form action={updateUserPhone} className="mt-3 flex items-end gap-2">
                <input type="hidden" name="id" value={user.id} />
                <div className="flex-1">
                  <label className="mb-1 block text-xs text-slate-500">
                    Phone (WhatsApp)
                  </label>
                  <Input
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    defaultValue={formatPhone(user.phone)}
                    className="text-sm"
                  />
                </div>
                <Button type="submit" variant="secondary">
                  Save
                </Button>
              </form>

              {user.id !== admin.id && (
                <form action={toggleUser} className="mt-2">
                  <input type="hidden" name="id" value={user.id} />
                  <input
                    type="hidden"
                    name="isActive"
                    value={String(!user.isActive)}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant={user.isActive ? "danger" : "success"}
                  >
                    {user.isActive ? "Disable login" : "Enable login"}
                  </Button>
                </form>
              )}
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
