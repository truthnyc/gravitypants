import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const db = new PGlite();
const ws = "11111111-1111-4111-8111-111111111111";
const otherWs = "22222222-2222-4222-8222-222222222222";
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE SCHEMA private;
    CREATE TABLE public.workspaces(id uuid PRIMARY KEY);
    INSERT INTO public.workspaces VALUES ('${ws}'), ('${otherWs}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${ws}'::uuid $$;
    CREATE FUNCTION public.is_platform_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(current_setting('test.staff', true), '') = 'true' $$;
    CREATE FUNCTION public.is_workspace_member(text) RETURNS boolean LANGUAGE sql AS $$ SELECT $1 = '${ws}' $$;
    GRANT USAGE ON SCHEMA public, private, auth TO authenticated;
  `);
  await db.exec(readFileSync("drizzle/migrations/0089_workspace_daily_reel_drafts.sql", "utf8"));
}, 30000);
beforeEach(async () => {
  await db.exec("RESET ROLE; DELETE FROM reel_draft_usage; SET test.staff = 'false'; SET ROLE authenticated;");
});
afterAll(async () => db.close());
const claim = async (workspace = ws) => (await db.query<{ result: { allowed: boolean; attempts?: number; staff?: boolean; resetsAt?: string } }>("SELECT public.claim_reel_draft($1) AS result", [workspace])).rows[0]?.result;
describe("durable daily workspace draft limit", () => {
  it("allows exactly 20 attempts and rejects the 21st without increasing the count", async () => {
    for (let i = 1; i <= 20; i++) expect(await claim()).toMatchObject({ allowed: true, attempts: i });
    expect(await claim()).toMatchObject({ allowed: false, attempts: 20 });
    const count = await db.query<{ attempts: number }>("SELECT attempts FROM reel_draft_usage");
    expect(count.rows[0]?.attempts).toBe(20);
  });
  it("counts cancelled attempts even when no AI work follows the claim", async () => {
    await claim(); // Caller closes the dialog; there is no refund operation.
    expect(await claim()).toMatchObject({ allowed: true, attempts: 2 });
  });
  it("starts a fresh allowance at the next UTC day and returns that midnight", async () => {
    await db.exec(`RESET ROLE; INSERT INTO reel_draft_usage VALUES ('${ws}', (now() AT TIME ZONE 'UTC')::date - 1, 20); SET ROLE authenticated;`);
    const result = await claim();
    expect(result).toMatchObject({ allowed: true, attempts: 1 });
    const expected = await db.query<{ reset: string }>("SELECT (((statement_timestamp() AT TIME ZONE 'UTC')::date + 1)::timestamp AT TIME ZONE 'UTC')::text AS reset");
    expect(new Date(result?.resetsAt ?? "").getTime()).toBe(new Date(expected.rows[0]?.reset ?? "").getTime());
  });
  it("never limits staff or charges their workspace allowance", async () => {
    await db.exec("SET test.staff = 'true'");
    for (let i = 0; i < 25; i++) expect(await claim()).toEqual({ allowed: true, staff: true });
    expect((await db.query("SELECT * FROM reel_draft_usage")).rows).toHaveLength(0);
  });
  it("rejects another workspace and denies direct count editing", async () => {
    await expect(claim(otherWs)).rejects.toThrow("Not authorized");
    await expect(db.exec(`INSERT INTO reel_draft_usage VALUES ('${ws}', current_date, 0)`)).rejects.toThrow("permission denied");
  });
});