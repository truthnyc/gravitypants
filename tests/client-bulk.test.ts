import { describe, expect, it } from "vitest";
import { assertClientActionResult, clientBulkInput, runClientBatch, toggleClientSelection } from "../src/lib/stillframe/client-bulk";

const input = { action: "suspend", reason: "Staff review", plan: "team", until: "2099-01-01", days: 7, confirmation: "" };
describe("Client batch actions", () => {
  it("reports failed writes instead of silently recording success", () => {
    expect(() => assertClientActionResult({ error: { message: "Write rejected" } })).toThrow("Couldn't complete this client action");
    expect(() => assertClientActionResult({ error: null })).not.toThrow();
  });
  it("preserves hidden selections and toggles only the matching clients", () => {
    expect(toggleClientSelection(["hidden", "a"], ["a", "b"], true)).toEqual(["hidden", "a", "b"]);
    expect(toggleClientSelection(["hidden", "a", "b"], ["a", "b"], false)).toEqual(["hidden"]);
  });
  it("requires explicit DELETE confirmation and a reason", () => {
    expect(clientBulkInput.safeParse({ ...input, action: "delete" }).success).toBe(false);
    expect(clientBulkInput.safeParse({ ...input, action: "delete", confirmation: "DELETE" }).success).toBe(true);
    expect(clientBulkInput.safeParse({ ...input, reason: "" }).success).toBe(false);
  });
  it("requires a valid future free-plan end date", () => {
    expect(clientBulkInput.safeParse({ ...input, action: "comp_plan", until: "invalid" }).success).toBe(false);
    expect(clientBulkInput.safeParse({ ...input, action: "comp_plan", until: "2000-01-01" }).success).toBe(false);
    expect(clientBulkInput.safeParse({ ...input, action: "comp_plan" }).success).toBe(true);
  });
  it("continues after failures without applying the action twice to a duplicated client", async () => {
    const calls: string[] = [];
    const result = await runClientBatch([{ id: "a", name: "A" }, { id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }], async (client) => { calls.push(client.id); if (client.id === "b") throw new Error("Denied"); });
    expect(calls).toEqual(["a", "b", "c"]);
    expect(result).toEqual({ succeeded: ["a", "c"], failed: [{ id: "b", name: "B", error: "Denied" }] });
  });
  it("refuses empty and oversized batches", async () => {
    await expect(runClientBatch([], async () => {})).rejects.toThrow("Select between 1 and 25");
    await expect(runClientBatch(Array.from({ length: 26 }, (_, index) => ({ id: String(index), name: "Client" })), async () => {})).rejects.toThrow("Select between 1 and 25");
  });
});