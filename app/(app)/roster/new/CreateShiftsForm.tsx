"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { createShifts, type ActionState } from "@/app/actions/duty";
import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  Select,
  cn,
} from "@/components/ui";
import { SHIFT_PRESETS, SHIFT_TYPES, type ShiftType } from "@/lib/constants";
import { formatTime } from "@/lib/time";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "Creating…" : "Create shifts"}
    </Button>
  );
}

export function CreateShiftsForm({
  galleries,
  agents,
  today,
  defaultGalleryId,
}: {
  galleries: { id: string; name: string; project: { code: string } }[];
  agents: { id: string; name: string }[];
  today: string;
  defaultGalleryId?: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    createShifts,
    null,
  );
  const [types, setTypes] = useState<ShiftType[]>(["MORNING", "EVENING"]);
  const [assignment, setAssignment] = useState<"open" | "assign">("open");
  // Controlled so a rejected submit (bad range, duplicates) keeps the choices.
  const [galleryId, setGalleryId] = useState(defaultGalleryId ?? galleries[0]?.id ?? "");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [skipWeekends, setSkipWeekends] = useState(false);
  const [agentId, setAgentId] = useState("");

  function toggleType(type: ShiftType) {
    setTypes((current) =>
      current.includes(type)
        ? current.filter((t) => t !== type)
        : [...current, type],
    );
  }

  return (
    <form action={formAction} className="space-y-4 px-4 pb-8">
      {state?.error && <Alert>{state.error}</Alert>}

      <Card className="space-y-4 p-4">
        <Field label="Sales gallery" htmlFor="galleryId">
          <Select
            id="galleryId"
            name="galleryId"
            value={galleryId}
            onChange={(event) => setGalleryId(event.target.value)}
            required
          >
            {galleries.map((gallery) => (
              <option key={gallery.id} value={gallery.id}>
                {gallery.project.code} — {gallery.name}
              </option>
            ))}
          </Select>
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

        <label className="flex items-center gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            name="skipWeekends"
            checked={skipWeekends}
            onChange={(event) => setSkipWeekends(event.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
          />
          Skip Saturdays and Sundays
        </label>
      </Card>

      <Card className="space-y-3 p-4">
        <p className="text-sm font-medium text-slate-700">Shifts per day</p>
        <div className="space-y-2">
          {SHIFT_TYPES.map((type) => {
            const preset = SHIFT_PRESETS[type];
            const checked = types.includes(type);
            return (
              <label
                key={type}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ring-1 ring-inset transition-colors",
                  checked
                    ? "bg-blue-50 ring-blue-600/30"
                    : "bg-white ring-slate-200",
                )}
              >
                <input
                  type="checkbox"
                  name="types"
                  value={type}
                  checked={checked}
                  onChange={() => toggleType(type)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span className="flex-1 text-sm">
                  <span className="font-medium text-slate-900">
                    {preset.label}
                  </span>
                  <span className="ml-2 text-slate-500">
                    {formatTime(preset.startTime)} – {formatTime(preset.endTime)}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="text-xs text-slate-500">
          Existing shifts of the same type on the same day are skipped, so it is
          safe to re-run this over a range you have already filled.
        </p>
      </Card>

      <Card className="space-y-3 p-4">
        <p className="text-sm font-medium text-slate-700">Who covers them?</p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setAssignment("open")}
            className={cn(
              "rounded-xl px-3 py-2.5 text-sm font-medium ring-1 ring-inset transition-colors",
              assignment === "open"
                ? "bg-blue-50 text-blue-800 ring-blue-600/30"
                : "bg-white text-slate-600 ring-slate-200",
            )}
          >
            Post as open
          </button>
          <button
            type="button"
            onClick={() => setAssignment("assign")}
            className={cn(
              "rounded-xl px-3 py-2.5 text-sm font-medium ring-1 ring-inset transition-colors",
              assignment === "assign"
                ? "bg-blue-50 text-blue-800 ring-blue-600/30"
                : "bg-white text-slate-600 ring-slate-200",
            )}
          >
            Assign an agent
          </button>
        </div>
        <input type="hidden" name="assignment" value={assignment} />

        {assignment === "assign" ? (
          <Field label="Agent" htmlFor="agentId">
            <Select
              id="agentId"
              name="agentId"
              value={agentId}
              onChange={(event) => setAgentId(event.target.value)}
              required
            >
              <option value="">Choose an agent…</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <p className="text-xs text-slate-500">
            Agents will see these under “Open” on the roster and can claim them
            first-come-first-serve.
          </p>
        )}
      </Card>

      <SubmitButton />
    </form>
  );
}
