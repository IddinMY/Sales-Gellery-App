"use client";

import { Select } from "@/components/ui";

/**
 * Admin quick-assign. Submits the enclosing form on change so reassigning a
 * shift is one tap rather than select-then-save.
 */
export function AssignSelect({
  agents,
  value,
}: {
  agents: { id: string; name: string }[];
  value: string;
}) {
  return (
    <Select
      name="agentId"
      defaultValue={value}
      aria-label="Assign agent"
      className="h-9 py-0 text-sm"
      onChange={(event) => event.currentTarget.form?.requestSubmit()}
    >
      <option value="">— Leave open —</option>
      {agents.map((agent) => (
        <option key={agent.id} value={agent.id}>
          {agent.name}
        </option>
      ))}
    </Select>
  );
}
