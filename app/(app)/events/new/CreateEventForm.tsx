"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { createEvent, type ActionState } from "@/app/actions/events";
import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  Textarea,
} from "@/components/ui";
import { PlusIcon, XIcon } from "@/components/icons";

type SlotRow = { key: number; startTime: string; endTime: string; capacity: number };

let nextKey = 3;

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "Creating…" : "Create event"}
    </Button>
  );
}

export function CreateEventForm({ today }: { today: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    createEvent,
    null,
  );

  // Controlled so a rejected submit keeps everything the admin typed.
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);

  // Slots are a per-day template: these times repeat on every date in range.
  const [slots, setSlots] = useState<SlotRow[]>([
    { key: 0, startTime: "10:00", endTime: "14:00", capacity: 3 },
    { key: 1, startTime: "14:00", endTime: "18:00", capacity: 3 },
    { key: 2, startTime: "18:00", endTime: "22:00", capacity: 2 },
  ]);

  function update(key: number, patch: Partial<SlotRow>) {
    setSlots((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  return (
    <form action={formAction} className="space-y-4 px-4 pb-8">
      {state?.error && <Alert>{state.error}</Alert>}

      <Card className="space-y-4 p-4">
        <Field label="Event name" htmlFor="name">
          <Input
            id="name"
            name="name"
            placeholder="e.g. Mid Valley Property Fair 2026"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </Field>

        <Field label="Location" htmlFor="location">
          <Input
            id="location"
            name="location"
            placeholder="e.g. Mid Valley Megamall, Centre Court"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            required
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="From" htmlFor="startDate">
            <Input
              id="startDate"
              name="startDate"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              required
            />
          </Field>
          <Field label="To" htmlFor="endDate">
            <Input
              id="endDate"
              name="endDate"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              required
            />
          </Field>
        </div>

        <Field label="Briefing notes (optional)" htmlFor="description">
          <Textarea
            id="description"
            name="description"
            rows={3}
            placeholder="Booth number, dress code, what to bring…"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
      </Card>

      <Card className="space-y-3 p-4">
        <div>
          <p className="text-sm font-medium text-slate-700">Time slots</p>
          <p className="mt-0.5 text-xs text-slate-500">
            These repeat on every day of the event. Set how many agents you need
            in each.
          </p>
        </div>

        <div className="space-y-2">
          {slots.map((slot) => (
            <div key={slot.key} className="flex items-end gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-xs text-slate-500">From</label>
                <Input
                  name="slotStart"
                  type="time"
                  step={300}
                  value={slot.startTime}
                  onChange={(event) =>
                    update(slot.key, { startTime: event.target.value })
                  }
                  className="px-2 text-sm"
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-xs text-slate-500">To</label>
                <Input
                  name="slotEnd"
                  type="time"
                  step={300}
                  value={slot.endTime}
                  onChange={(event) =>
                    update(slot.key, { endTime: event.target.value })
                  }
                  className="px-2 text-sm"
                />
              </div>
              <div className="w-20">
                <label className="mb-1 block text-xs text-slate-500">
                  Agents
                </label>
                <Input
                  name="slotCapacity"
                  type="number"
                  min={1}
                  max={50}
                  value={slot.capacity}
                  onChange={(event) =>
                    update(slot.key, { capacity: Number(event.target.value) })
                  }
                  className="px-2 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  setSlots((rows) => rows.filter((row) => row.key !== slot.key))
                }
                disabled={slots.length === 1}
                className="mb-1 flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                aria-label="Remove slot"
              >
                <XIcon width={18} height={18} />
              </button>
            </div>
          ))}
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() =>
            setSlots((rows) => [
              ...rows,
              {
                key: nextKey++,
                startTime: "10:00",
                endTime: "14:00",
                capacity: 2,
              },
            ])
          }
        >
          <PlusIcon width={16} height={16} />
          Add slot
        </Button>
      </Card>

      <SubmitButton />
    </form>
  );
}
