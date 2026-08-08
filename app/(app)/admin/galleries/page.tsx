import { toggleGallery, updateGallery } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SubHeader } from "@/components/AppHeader";
import { Badge, Button, Card, EmptyState, Input } from "@/components/ui";
import { GalleryForm } from "./GalleryForm";

export const metadata = { title: "Galleries · Admin" };

export default async function AdminGalleriesPage() {
  await requireAdmin();

  const [galleries, projects] = await Promise.all([
    prisma.gallery.findMany({
      include: { project: { select: { name: true, code: true } } },
      orderBy: [{ isActive: "desc" }, { project: { name: "asc" } }, { name: "asc" }],
    }),
    prisma.project.findMany({
      where: { isActive: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <>
      <SubHeader title="Sales galleries" backHref="/admin" />

      <div className="space-y-3 px-4 pt-4">
        {projects.length === 0 ? (
          <EmptyState
            title="Add a project first"
            description="Galleries belong to a project, so create one before adding galleries."
          />
        ) : (
          <GalleryForm projects={projects} />
        )}

        <div className="space-y-2">
          {galleries.map((gallery) => (
            <Card key={gallery.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{gallery.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {gallery.address}
                  </p>
                </div>
                <Badge tone={gallery.isActive ? "green" : "gray"}>
                  {gallery.project.code}
                </Badge>
              </div>

              {/* Inline edit — the fields agents feel day to day. */}
              <form
                action={updateGallery}
                className="mt-3 flex items-end gap-2"
              >
                <input type="hidden" name="id" value={gallery.id} />
                <div className="flex-1">
                  <label className="mb-1 block text-xs text-slate-500">
                    Opens
                  </label>
                  <Input
                    name="openTime"
                    type="time"
                    step={300}
                    defaultValue={gallery.openTime}
                    className="px-2 text-sm"
                  />
                </div>
                <div className="flex-1">
                  <label className="mb-1 block text-xs text-slate-500">
                    Closes
                  </label>
                  <Input
                    name="closeTime"
                    type="time"
                    step={300}
                    defaultValue={gallery.closeTime}
                    className="px-2 text-sm"
                  />
                </div>
                <div className="w-16">
                  <label className="mb-1 block text-xs text-slate-500">
                    Cap.
                  </label>
                  <Input
                    name="viewingCapacity"
                    type="number"
                    min={1}
                    max={20}
                    defaultValue={gallery.viewingCapacity}
                    className="px-2 text-sm"
                  />
                </div>
                <Button type="submit" size="md" variant="secondary">
                  Save
                </Button>
              </form>

              <form action={toggleGallery} className="mt-2">
                <input type="hidden" name="id" value={gallery.id} />
                <input
                  type="hidden"
                  name="isActive"
                  value={String(!gallery.isActive)}
                />
                <Button
                  type="submit"
                  size="sm"
                  variant={gallery.isActive ? "danger" : "success"}
                >
                  {gallery.isActive ? "Archive gallery" : "Restore gallery"}
                </Button>
              </form>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
