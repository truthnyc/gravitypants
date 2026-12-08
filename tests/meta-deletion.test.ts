import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";

const db = new PGlite();
const oldCode = "11111111-1111-4111-8111-111111111111";
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE public.meta_connections (workspace_id uuid PRIMARY KEY, meta_user_id text);
    GRANT ALL ON public.meta_connections TO service_role;`);
  await db.exec(readFileSync("drizzle/migrations/0069_meta_deletion_status_receipts.sql", "utf8"));
  await db.exec(`INSERT INTO meta_deletion_requests (code) VALUES ('${oldCode}');`);
  await db.exec(readFileSync("drizzle/migrations/0071_extend_meta_deletion_review_status.sql", "utf8"));
}, 30000);
beforeEach(async () => {
  await db.exec(`BEGIN; INSERT INTO meta_connections VALUES ('22222222-2222-4222-8222-222222222222', 'meta-review-test'); SET LOCAL ROLE service_role;`);
});
afterEach(async () => { await db.exec("ROLLBACK"); });
afterAll(async () => { await db.close(); });
it("saves the returned confirmation code with completed status and dates after deleting the connection", async () => {
  const deleted = await db.query<{ code: string }>("SELECT complete_meta_deletion('meta-review-test')::text AS code");
  const code = deleted.rows[0]?.code;
  expect(code).toBeTruthy();
  const result = await db.query<{ confirmation_code: string; status: string; meta_user_id: string; dated: boolean }>("SELECT confirmation_code, status, meta_user_id, completed_at >= requested_at AS dated FROM meta_deletion_requests WHERE confirmation_code = $1", [code]);
  expect(result.rows[0]).toEqual({ confirmation_code: code, status: "completed", meta_user_id: "meta-review-test", dated: true });
  expect((await db.query<{ count: number }>("SELECT count(*)::int AS count FROM meta_connections WHERE meta_user_id='meta-review-test'")).rows[0]?.count).toBe(0);
});
it("preserves existing confirmation codes", async () => {
  expect((await db.query<{ confirmation_code: string }>("SELECT confirmation_code FROM meta_deletion_requests WHERE code=$1", [oldCode])).rows[0]?.confirmation_code).toBe(oldCode);
});
it.each(["anon", "authenticated"])("blocks %s from directly reading deletion receipts", async (role) => {
  await db.exec(`SET LOCAL ROLE ${role}`);
  await expect(db.query("SELECT * FROM meta_deletion_requests")).rejects.toThrow("permission denied");
});
it("rolls connection deletion back when receipt creation fails", async () => {
  await db.exec(`RESET ROLE; CREATE FUNCTION reject_receipt() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'receipt failed'; END $$;
    CREATE TRIGGER reject_receipt BEFORE INSERT ON meta_deletion_requests FOR EACH ROW EXECUTE FUNCTION reject_receipt(); SET LOCAL ROLE service_role; SAVEPOINT attempt;`);
  await expect(db.query("SELECT complete_meta_deletion('meta-review-test')")).rejects.toThrow("receipt failed");
  await db.exec("ROLLBACK TO SAVEPOINT attempt");
  expect((await db.query<{ count: number }>("SELECT count(*)::int AS count FROM meta_connections WHERE meta_user_id='meta-review-test'")).rows[0]?.count).toBe(1);
});
