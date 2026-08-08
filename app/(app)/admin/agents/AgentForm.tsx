"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { createUser, type ActionState } from "@/app/actions/admin";
import { Alert, Button, Card, Field, Input, Select } from "@/components/ui";
import { PlusIcon } from "@/components/icons";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? "Saving…" : "Add person"}
    </Button>
  );
}

export function AgentForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(
    createUser,
    null,
  );
  const [open, setOpen] = useState(false);

  // Controlled — see the note in ProjectForm about React 19 resetting forms.
  const empty = {
    name: "",
    email: "",
    phone: "",
    role: "AGENT",
    password: "",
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
          Add an agent or admin
        </Button>
      </>
    );
  }

  return (
    <Card className="p-4">
      <form action={formAction} className="space-y-3">
        {state?.error && <Alert>{state.error}</Alert>}
        {state?.ok && <Alert tone="green">{state.ok}</Alert>}

        <Field label="Full name" htmlFor="name">
          <Input
            id="name"
            name="name"
            placeholder="Ahmad Faizal"
            value={values.name}
            onChange={set("name")}
            required
          />
        </Field>

        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            name="email"
            type="email"
            autoCapitalize="none"
            placeholder="faizal@skylineproperties.my"
            value={values.email}
            onChange={set("email")}
            required
          />
        </Field>

        <Field
          label="Phone"
          htmlFor="phone"
          hint="Used for the WhatsApp hand-over links on the board."
        >
          <Input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            placeholder="012-345 6789"
            value={values.phone}
            onChange={set("phone")}
            required
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Role" htmlFor="role">
            <Select
              id="role"
              name="role"
              value={values.role}
              onChange={set("role")}
            >
              <option value="AGENT">Agent</option>
              <option value="ADMIN">Admin</option>
            </Select>
          </Field>
          <Field label="Temp password" htmlFor="password" hint="Min 8 characters.">
            <Input
              id="password"
              name="password"
              type="text"
              minLength={8}
              placeholder="password123"
              value={values.password}
              onChange={set("password")}
              required
            />
          </Field>
        </div>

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
