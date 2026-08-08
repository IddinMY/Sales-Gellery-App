import { toggleProject } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SubHeader } from "@/components/AppHeader";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { ProjectForm } from "./ProjectForm";

export const metadata = { title: "Projects · Admin" };

export default async function AdminProjectsPage() {
  await requireAdmin();

  const projects = await prisma.project.findMany({
    include: { _count: { select: { galleries: true } } },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });

  return (
    <>
      <SubHeader title="Projects" backHref="/admin" />

      <div className="space-y-3 px-4 pt-4">
        <ProjectForm />

        {projects.length === 0 ? (
          <EmptyState
            title="No projects yet"
            description="Add your first project to start creating galleries."
          />
        ) : (
          <div className="space-y-2">
            {projects.map((project) => (
              <Card key={project.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {project.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {project.developer} · {project.location}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {project._count.galleries} galler
                      {project._count.galleries === 1 ? "y" : "ies"}
                    </p>
                  </div>
                  <Badge tone={project.isActive ? "green" : "gray"}>
                    {project.code}
                  </Badge>
                </div>

                <form action={toggleProject} className="mt-3">
                  <input type="hidden" name="id" value={project.id} />
                  <input
                    type="hidden"
                    name="isActive"
                    value={String(!project.isActive)}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant={project.isActive ? "danger" : "success"}
                  >
                    {project.isActive ? "Archive" : "Restore"}
                  </Button>
                </form>
              </Card>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
