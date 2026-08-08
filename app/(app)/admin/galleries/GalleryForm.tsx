"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { createGallery, type ActionState } from "@/app/actions/admin";
import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui";
import { PlusIcon } from "@/components/icons";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? "Saving…" : "Add gallery"}
    </Button>
  );
}

export function GalleryForm({
  projects,
}: {
  projects: { id: string; name: string; code: string }[];
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    createGallery,
    null,
  );
  const [open, setOpen] = useState(false);

  // Controlled — see the note in ProjectForm about React 19 resetting forms.
  const empty = {
    projectId: projects[0]?.id ?? "",
    name: "",
    address: "",
    openTime: "09:30",
    closeTime: "18:00",
    viewingCapacity: "2",
  };
  const [values, setValues] = useState(empty);
  const set = (key: keyof typeof empty) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));

  // useActionState hands back a fresh object per submission, so comparing
  // identity tells us a new result arrived. Adjusting state during render is
  // the supported way to react to that without an effect.
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state?.ok) setValues(empty);
  }

  if (!open) {
    return (
      <>
        {state?.ok && <Alert tone="green">{state.ok}</Alert>}
        <Button variant="secondary" className="w-full" onClick={() => setOpen(true)}>
          <PlusIcon width={16} height={16} />
          Add a sales gallery
        </Button>
      </>
    );
  }

  return (
    <Card className="p-4">
      <form action={formAction} className="space-y-3">
        {state?.error && <Alert>{state.error}</Alert>}
        {state?.ok && <Alert tone="green">{state.ok}</Alert>}

        <Field label="Project" htmlFor="projectId">
          <Select
            id="projectId"
            name="projectId"
            value={values.projectId}
            onChange={set("projectId")}
            required
          >
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.code} — {project.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Gallery name" htmlFor="name">
          <Input
            id="name"
            name="name"
            placeholder="Damai Main Sales Gallery"
            value={values.name}
            onChange={set("name")}
            required
          />
        </Field>

        <Field label="Address" htmlFor="address">
          <Textarea
            id="address"
            name="address"
            rows={2}
            placeholder="Jalan SS2/24, 47300 Petaling Jaya, Selangor"
            value={values.address}
            onChange={set("address")}
            required
          />
        </Field>

        <div className="grid grid-cols-3 gap-2">
          <Field label="Opens" htmlFor="openTime">
            <Input
              id="openTime"
              name="openTime"
              type="time"
              step={300}
              value={values.openTime}
              onChange={set("openTime")}
              className="px-2 text-sm"
              required
            />
          </Field>
          <Field label="Closes" htmlFor="closeTime">
            <Input
              id="closeTime"
              name="closeTime"
              type="time"
              step={300}
              value={values.closeTime}
              onChange={set("closeTime")}
              className="px-2 text-sm"
              required
            />
          </Field>
          <Field label="Capacity" htmlFor="viewingCapacity">
            <Input
              id="viewingCapacity"
              name="viewingCapacity"
              type="number"
              min={1}
              max={20}
              value={values.viewingCapacity}
              onChange={set("viewingCapacity")}
              className="px-2 text-sm"
              required
            />
          </Field>
        </div>
        <p className="text-xs text-slate-500">
          Capacity is how many client viewings can overlap here at one time.
        </p>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            onClick={() => setOpen(false)}
          >
            Close
          </Button>
          <div className="flex-1">
            <SubmitButton />
          </div>
        </div>
      </form>
    </Card>
  );
}
