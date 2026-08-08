"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { createProject, type ActionState } from "@/app/actions/admin";
import { Alert, Button, Card, Field, Input } from "@/components/ui";
import { PlusIcon } from "@/components/icons";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? "Saving…" : "Add project"}
    </Button>
  );
}

export function ProjectForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(
    createProject,
    null,
  );
  const [open, setOpen] = useState(false);

  // Fields are controlled: React 19 wipes uncontrolled inputs once a form
  // action settles, which would throw away everything on a validation error.
  // Clearing on success is done explicitly instead.
  const empty = { name: "", code: "", location: "", developer: "" };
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
          Add a project
        </Button>
      </>
    );
  }

  return (
    <Card className="p-4">
      <form action={formAction} className="space-y-3">
        {state?.error && <Alert>{state.error}</Alert>}
        {state?.ok && <Alert tone="green">{state.ok}</Alert>}

        <Field label="Project name" htmlFor="name">
          <Input
            id="name"
            name="name"
            placeholder="Residensi Damai"
            value={values.name}
            onChange={set("name")}
            required
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Code" htmlFor="code" hint="Short tag, e.g. RSD">
            <Input
              id="code"
              name="code"
              placeholder="RSD"
              maxLength={8}
              className="uppercase"
              value={values.code}
              onChange={set("code")}
              required
            />
          </Field>
          <Field label="Location" htmlFor="location">
            <Input
              id="location"
              name="location"
              placeholder="Petaling Jaya"
              value={values.location}
              onChange={set("location")}
              required
            />
          </Field>
        </div>

        <Field label="Developer" htmlFor="developer">
          <Input
            id="developer"
            name="developer"
            placeholder="Skyline Development Bhd"
            value={values.developer}
            onChange={set("developer")}
            required
          />
        </Field>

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
