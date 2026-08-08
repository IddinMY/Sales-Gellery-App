import { requireAdmin } from "@/lib/auth";
import { todayKL } from "@/lib/time";
import { SubHeader } from "@/components/AppHeader";
import { CreateEventForm } from "./CreateEventForm";

export const metadata = { title: "New event · Skyline" };

export default async function NewEventPage() {
  await requireAdmin();

  return (
    <>
      <SubHeader title="New event" backHref="/events" />
      <div className="pt-4">
        <CreateEventForm today={todayKL()} />
      </div>
    </>
  );
}
