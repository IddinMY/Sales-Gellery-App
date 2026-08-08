"use client";

import { useRouter } from "next/navigation";
import { Select } from "@/components/ui";

/**
 * Gallery + date pickers that navigate on change, so the calendar stays a
 * server-rendered page driven entirely by its query string.
 */
export function GalleryDayPicker({
  galleries,
  galleryId,
  date,
}: {
  galleries: { id: string; name: string; project: { code: string } }[];
  galleryId: string;
  date: string;
}) {
  const router = useRouter();

  function go(nextGalleryId: string, nextDate: string) {
    router.push(
      `/appointments/calendar?galleryId=${nextGalleryId}&date=${nextDate}`,
    );
  }

  return (
    <div className="space-y-2">
      <Select
        aria-label="Sales gallery"
        value={galleryId}
        onChange={(event) => go(event.target.value, date)}
      >
        {galleries.map((gallery) => (
          <option key={gallery.id} value={gallery.id}>
            {gallery.project.code} — {gallery.name}
          </option>
        ))}
      </Select>
      <input
        type="date"
        aria-label="Date"
        className="w-full rounded-xl border-0 bg-white px-3 py-2.5 text-base text-slate-900 ring-1 ring-slate-300 ring-inset focus:ring-2 focus:ring-blue-600 focus:ring-inset"
        value={date}
        onChange={(event) => {
          if (event.target.value) go(galleryId, event.target.value);
        }}
      />
    </div>
  );
}
