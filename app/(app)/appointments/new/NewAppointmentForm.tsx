"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  createAppointment,
  type ActionState,
} from "@/app/actions/appointments";
import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui";
import { DURATION_OPTIONS } from "@/lib/constants";
import { addMinutes, formatDuration, formatTime } from "@/lib/time";

export type GalleryOption = {
  id: string;
  name: string;
  openTime: string;
  closeTime: string;
  viewingCapacity: number;
  projectId: string;
};

export type ProjectOption = { id: string; name: string; code: string };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "Saving…" : "Create appointment"}
    </Button>
  );
}

export function NewAppointmentForm({
  projects,
  galleries,
  today,
  defaultProjectId,
  defaultGalleryId,
  defaultDate,
}: {
  projects: ProjectOption[];
  galleries: GalleryOption[];
  today: string;
  defaultProjectId?: string;
  defaultGalleryId?: string;
  defaultDate?: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    createAppointment,
    null,
  );

  const [projectId, setProjectId] = useState(
    defaultProjectId ?? projects[0]?.id ?? "",
  );
  const projectGalleries = useMemo(
    () => galleries.filter((gallery) => gallery.projectId === projectId),
    [galleries, projectId],
  );

  const [galleryId, setGalleryId] = useState(
    defaultGalleryId ??
      galleries.find((g) => g.projectId === projectId)?.id ??
      "",
  );
  const gallery =
    projectGalleries.find((g) => g.id === galleryId) ?? projectGalleries[0];

  const [date, setDate] = useState(defaultDate ?? today);
  const [startTime, setStartTime] = useState(gallery?.openTime ?? "10:00");
  const [durationMins, setDurationMins] = useState(60);

  // React 19 clears uncontrolled fields once a form action settles. If the
  // server rejects the booking (say the gallery is at capacity) the agent must
  // not lose the client details they just typed, so these are controlled.
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [notes, setNotes] = useState("");

  const endTime = addMinutes(startTime, durationMins);
  const outsideHours =
    gallery && (startTime < gallery.openTime || endTime > gallery.closeTime);

  function onProjectChange(nextProjectId: string) {
    setProjectId(nextProjectId);
    const first = galleries.find((g) => g.projectId === nextProjectId);
    if (first) {
      setGalleryId(first.id);
      setStartTime((current) =>
        current < first.openTime ? first.openTime : current,
      );
    }
  }

  return (
    <form action={formAction} className="space-y-4 px-4 pb-8">
      {state?.error && <Alert>{state.error}</Alert>}

      <Card className="space-y-4 p-4">
        <Field label="Project" htmlFor="projectId">
          <Select
            id="projectId"
            name="projectId"
            value={projectId}
            onChange={(event) => onProjectChange(event.target.value)}
          >
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name} ({project.code})
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Sales gallery"
          htmlFor="galleryId"
          hint={
            gallery
              ? `Open ${formatTime(gallery.openTime)} – ${formatTime(
                  gallery.closeTime,
                )} · up to ${gallery.viewingCapacity} viewings at a time`
              : undefined
          }
        >
          <Select
            id="galleryId"
            name="galleryId"
            value={galleryId}
            onChange={(event) => setGalleryId(event.target.value)}
            required
          >
            {projectGalleries.length === 0 && (
              <option value="">No galleries for this project</option>
            )}
            {projectGalleries.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </Select>
        </Field>
      </Card>

      <Card className="space-y-4 p-4">
        <Field label="Date" htmlFor="date">
          <Input
            id="date"
            name="date"
            type="date"
            min={today}
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Start time" htmlFor="startTime">
            <Input
              id="startTime"
              name="startTime"
              type="time"
              step={300}
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              required
            />
          </Field>

          <Field label="Duration" htmlFor="durationMins">
            <Select
              id="durationMins"
              name="durationMins"
              value={durationMins}
              onChange={(event) => setDurationMins(Number(event.target.value))}
            >
              {DURATION_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {formatDuration(minutes)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <p className="text-sm text-slate-600">
          Ends at{" "}
          <span className="font-semibold text-slate-900">
            {formatTime(endTime)}
          </span>
        </p>

        {outsideHours && (
          <Alert tone="amber">
            This runs outside the gallery&apos;s opening hours. That&apos;s
            allowed — just make sure someone is on duty to let the client in.
          </Alert>
        )}

        {galleryId && (
          <Link
            href={`/appointments/calendar?galleryId=${galleryId}&date=${date}`}
            className="inline-block text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            See what&apos;s already booked that day →
          </Link>
        )}
      </Card>

      <Card className="space-y-4 p-4">
        <Field label="Client name" htmlFor="clientName">
          <Input
            id="clientName"
            name="clientName"
            placeholder="e.g. Encik Zulkifli Hassan"
            autoComplete="off"
            value={clientName}
            onChange={(event) => setClientName(event.target.value)}
            required
          />
        </Field>

        <Field
          label="Client phone"
          htmlFor="clientPhone"
          hint="Malaysian number — 012-345 6789 or +60 12 345 6789."
        >
          <Input
            id="clientPhone"
            name="clientPhone"
            type="tel"
            inputMode="tel"
            placeholder="012-345 6789"
            value={clientPhone}
            onChange={(event) => setClientPhone(event.target.value)}
            required
          />
        </Field>

        <Field label="Notes (optional)" htmlFor="notes">
          <Textarea
            id="notes"
            name="notes"
            rows={3}
            placeholder="Budget, unit type, who's coming along…"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </Field>
      </Card>

      <SubmitButton />
    </form>
  );
}
