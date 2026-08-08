"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { requestSwap, type ActionState } from "@/app/actions/duty";
import { Alert, Button, Card, Field, Select, Textarea } from "@/components/ui";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "Sending…" : "Send swap request"}
    </Button>
  );
}

export function RequestSwapForm({
  shiftId,
  agents,
}: {
  shiftId: string;
  agents: { id: string; name: string }[];
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    requestSwap,
    null,
  );
  // Controlled so a rejected request keeps the agent's message.
  const [toAgentId, setToAgentId] = useState("");
  const [message, setMessage] = useState("");

  return (
    <form action={formAction} className="space-y-4 px-4 pb-8">
      {state?.error && <Alert>{state.error}</Alert>}
      <input type="hidden" name="shiftId" value={shiftId} />

      <Card className="space-y-4 p-4">
        <Field
          label="Ask which agent?"
          htmlFor="toAgentId"
          hint="The duty only moves once they accept."
        >
          <Select
            id="toAgentId"
            name="toAgentId"
            value={toAgentId}
            onChange={(event) => setToAgentId(event.target.value)}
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

        <Field label="Message (optional)" htmlFor="message">
          <Textarea
            id="message"
            name="message"
            rows={3}
            placeholder="Why you need the swap, and what you can offer in return."
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        </Field>
      </Card>

      <SubmitButton />
    </form>
  );
}
