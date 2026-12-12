import { z } from "zod";

export const CLIENT_ACTIONS = ["comp_plan", "end_comp", "extend_trial", "reset_exports", "suspend", "unsuspend", "delete"] as const;
export type ClientBulkAction = (typeof CLIENT_ACTIONS)[number];
export const CLIENT_ACTION_LABELS: Record<ClientBulkAction, string> = {
  comp_plan: "Give free plan", end_comp: "End free plan", extend_trial: "Extend trial",
  reset_exports: "Reset exports", suspend: "Pause clients", unsuspend: "Unpause clients", delete: "Delete clients",
};
export type BulkClient = { id: string; name: string };
export const CLIENT_BATCH_LIMIT = 25;

export function assertClientActionResult(result: { error?: unknown }) {
  if (result.error) throw new Error("Couldn't complete this client action. Please try again.");
}

export function toggleClientSelection(selected: string[], ids: string[], checked: boolean) {
  return checked ? Array.from(new Set([...selected, ...ids])) : selected.filter((id) => !ids.includes(id));
}

export const clientBulkInput = z.object({
  action: z.enum(CLIENT_ACTIONS), reason: z.string().trim().min(3).max(300),
  plan: z.enum(["starter", "simple", "business", "team"]),
  until: z.string(), days: z.number().int().min(1).max(365), confirmation: z.string(),
}).superRefine((value, ctx) => {
  if (value.action === "delete" && value.confirmation !== "DELETE") ctx.addIssue({ code: "custom", path: ["confirmation"], message: "Type DELETE to confirm." });
  if (value.action === "comp_plan" && (!Number.isFinite(Date.parse(value.until)) || Date.parse(value.until) <= Date.now())) ctx.addIssue({ code: "custom", path: ["until"], message: "Choose a future end date." });
});

export async function runClientBatch(clients: BulkClient[], perform: (client: BulkClient) => Promise<unknown>, progress: (done: number) => void = () => {}) {
  if (!clients.length || clients.length > CLIENT_BATCH_LIMIT) throw new Error(`Select between 1 and ${CLIENT_BATCH_LIMIT} clients.`);
  const unique = Array.from(new Map(clients.map((client) => [client.id, client])).values());
  const succeeded: string[] = [];
  const failed: { id: string; name: string; error: string }[] = [];
  for (const client of unique) {
    try { await perform(client); succeeded.push(client.id); }
    catch (error) { failed.push({ ...client, error: error instanceof Error ? error.message : "Couldn't update this client." }); }
    progress(succeeded.length + failed.length);
  }
  return { succeeded, failed };
}