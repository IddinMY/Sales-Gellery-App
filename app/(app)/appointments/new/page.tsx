import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayKL } from "@/lib/time";
import { SubHeader } from "@/components/AppHeader";
import { EmptyState } from "@/components/ui";
import { NewAppointmentForm } from "./NewAppointmentForm";

export const metadata = { title: "New appointment · Skyline" };

export default async function NewAppointmentPage({
  searchParams,
}: PageProps<"/appointments/new">) {
  await requireUser();
  const params = await searchParams;

  const projects = await prisma.project.findMany({
    where: { isActive: true, galleries: { some: { isActive: true } } },
    select: {
      id: true,
      name: true,
      code: true,
      galleries: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          openTime: true,
          closeTime: true,
          viewingCapacity: true,
          projectId: true,
        },
        orderBy: { name: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });

  const galleries = projects.flatMap((project) => project.galleries);
  const preselected = galleries.find(
    (gallery) => gallery.id === params.galleryId,
  );

  return (
    <>
      <SubHeader title="New appointment" backHref="/appointments" />

      {galleries.length === 0 ? (
        <div className="px-4 pt-6">
          <EmptyState
            title="No sales galleries yet"
            description="An admin needs to add at least one project and gallery before appointments can be booked."
          />
        </div>
      ) : (
        <div className="pt-4">
          <NewAppointmentForm
            projects={projects.map(({ id, name, code }) => ({ id, name, code }))}
            galleries={galleries}
            today={todayKL()}
            defaultProjectId={preselected?.projectId}
            defaultGalleryId={preselected?.id}
            defaultDate={
              typeof params.date === "string" ? params.date : undefined
            }
          />
        </div>
      )}
    </>
  );
}
