import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayKL } from "@/lib/time";
import { SubHeader } from "@/components/AppHeader";
import { EmptyState } from "@/components/ui";
import { CreateShiftsForm } from "./CreateShiftsForm";

export const metadata = { title: "Create duty shifts · Skyline" };

export default async function NewShiftsPage({
  searchParams,
}: PageProps<"/roster/new">) {
  await requireAdmin();
  const params = await searchParams;

  const [galleries, agents] = await Promise.all([
    prisma.gallery.findMany({
      where: { isActive: true },
      select: { id: true, name: true, project: { select: { code: true } } },
      orderBy: [{ project: { name: "asc" } }, { name: "asc" }],
    }),
    prisma.user.findMany({
      where: { isActive: true, role: "AGENT" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <>
      <SubHeader title="Create duty shifts" backHref="/roster" />
      {galleries.length === 0 ? (
        <div className="px-4 pt-6">
          <EmptyState
            title="No galleries yet"
            description="Add a project and a sales gallery before creating a roster."
          />
        </div>
      ) : (
        <div className="pt-4">
          <CreateShiftsForm
            galleries={galleries}
            agents={agents}
            today={todayKL()}
            defaultGalleryId={
              typeof params.galleryId === "string" ? params.galleryId : undefined
            }
          />
        </div>
      )}
    </>
  );
}
