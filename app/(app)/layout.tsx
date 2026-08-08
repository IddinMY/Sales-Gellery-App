import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();

  // Drives the badge on the Roster tab so incoming swap requests are visible
  // from anywhere in the app.
  const pendingSwaps = await prisma.swapRequest.count({
    where: { toAgentId: user.id, status: "PENDING" },
  });

  return (
    <div className="min-h-dvh">
      <AppHeader user={user} />
      <main className="mx-auto max-w-2xl pb-24">{children}</main>
      <BottomNav pendingSwaps={pendingSwaps} />
    </div>
  );
}
