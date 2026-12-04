import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const admin = "11111111-1111-4111-8111-111111111111";
const brand = "22222222-2222-4222-8222-222222222222";
const reel = "33333333-3333-4333-8333-333333333333";
const ws = "44444444-4444-4444-8444-444444444444";
const db = new PGlite();

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.directory_brands (id uuid primary key, workspace_id uuid, name text, slug text, website_url text, status text);
    CREATE TABLE public.directory_reels (id uuid primary key, brand_id uuid references public.directory_brands on delete cascade, status text, in_showcase boolean);
    CREATE TABLE public.site_reels (id uuid primary key, brand_id uuid references public.directory_brands on delete set null, published boolean);
    CREATE TABLE public.permission_log (brand_id uuid references public.directory_brands);
    CREATE TABLE public.directory_featured_reels (kind text, reel_id uuid);
    CREATE TABLE public.directory_likes (target_type text, target_id uuid);
    CREATE TABLE public.brand_requests (created_brand_id uuid references public.directory_brands);
    CREATE TABLE public.admin_audit_log (admin_user_id uuid, action text, workspace_id uuid, target text, reason text);
    CREATE TABLE public.projects (id uuid primary key, workspace_id uuid);
    CREATE TABLE public.brand_outreach (id uuid primary key);
    CREATE FUNCTION public.has_role(uuid, text) RETURNS boolean LANGUAGE sql AS $$ SELECT $1 = '${admin}'::uuid AND $2 = 'admin' $$;
    GRANT USAGE ON SCHEMA public TO service_role;
    GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
  `);
  await db.exec(readFileSync("drizzle/migrations/0066_admin_delete_draft_brand.sql", "utf8"));
}, 30000);
beforeEach(async () => {
  await db.exec(`BEGIN;
    INSERT INTO directory_brands VALUES ('${brand}', '${ws}', 'Test brand', 'test-brand', 'https://brand.example', 'draft');
    INSERT INTO directory_reels VALUES ('${reel}', '${brand}', 'private', false);
    INSERT INTO site_reels VALUES ('${reel}', '${brand}', true);
    INSERT INTO brand_requests VALUES ('${brand}');
    INSERT INTO directory_featured_reels VALUES ('directory', '${reel}');
    INSERT INTO directory_likes VALUES ('directory', '${reel}');
    INSERT INTO projects VALUES ('${reel}', '${ws}');
    INSERT INTO brand_outreach VALUES ('${brand}');
    SET LOCAL ROLE service_role;
  `);
});
afterEach(async () => { await db.exec("ROLLBACK"); });
afterAll(async () => { await db.close(); });
const remove = (who = admin) => db.query<{ deleted: boolean }>("select admin_delete_draft_brand($1, $2) as deleted", [brand, who]);

describe("Draft brand deletion transaction", () => {
  it("deletes a draft and its private listings, retaining invitations, ads and website reels", async () => {
    expect((await remove()).rows[0]?.deleted).toBe(true);
    const { rows } = await db.query<{ brands: number; reels: number; ads: number; invites: number; websites: number; linked: number; picks: number; likes: number; requests: number; audit: number }>(`SELECT
      (SELECT count(*)::int FROM directory_brands) brands,
      (SELECT count(*)::int FROM directory_reels) reels,
      (SELECT count(*)::int FROM projects) ads,
      (SELECT count(*)::int FROM brand_outreach) invites,
      (SELECT count(*)::int FROM site_reels WHERE published) websites,
      (SELECT count(*)::int FROM site_reels WHERE brand_id IS NOT NULL) linked,
      (SELECT count(*)::int FROM directory_featured_reels) picks,
      (SELECT count(*)::int FROM directory_likes) likes,
      (SELECT count(*)::int FROM brand_requests WHERE created_brand_id IS NULL) requests,
      (SELECT count(*)::int FROM admin_audit_log WHERE action = 'directory_brand_delete' AND admin_user_id = '${admin}' AND target = '${brand}') audit`);
    expect(rows[0]).toEqual({ brands: 0, reels: 0, ads: 1, invites: 1, websites: 1, linked: 0, picks: 0, likes: 0, requests: 1, audit: 1 });
  });
  it("refuses live brand pages", async () => {
    await db.exec("UPDATE directory_brands SET status = 'live'");
    await expect(remove()).rejects.toThrow("Only draft brand pages");
  });
  it("refuses a draft with live Directory reels", async () => {
    await db.exec("UPDATE directory_reels SET status = 'live'");
    await expect(remove()).rejects.toThrow("live reels");
  });
  it("preserves recorded sharing permissions", async () => {
    await db.exec(`INSERT INTO permission_log VALUES ('${brand}')`);
    await expect(remove()).rejects.toThrow("recorded sharing permissions");
  });
  it("refuses a non-staff identity even through the privileged call", async () => {
    await expect(remove(ws)).rejects.toThrow("Not authorized");
  });
  it("denies direct calls by signed-in customers", async () => {
    await db.exec("SET LOCAL ROLE authenticated");
    await expect(remove()).rejects.toThrow("permission denied");
  });
  it("repeat deletion creates no second audit entry", async () => {
    await remove();
    expect((await remove()).rows[0]?.deleted).toBe(false);
    const result = await db.query<{ count: number }>("SELECT count(*)::int count FROM admin_audit_log");
    expect(result.rows[0]?.count).toBe(1);
  });
  it("rolls back unlinking and deletion if audit logging fails", async () => {
    await db.exec(`RESET ROLE; CREATE FUNCTION public.reject_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit failed'; END $$;
      CREATE TRIGGER reject_audit BEFORE INSERT ON admin_audit_log FOR EACH ROW EXECUTE FUNCTION public.reject_audit(); SET LOCAL ROLE service_role; SAVEPOINT attempt;`);
    await expect(remove()).rejects.toThrow("audit failed");
    await db.exec("ROLLBACK TO SAVEPOINT attempt");
    const result = await db.query<{ brands: number; linked: number }>("SELECT (SELECT count(*)::int FROM directory_brands) brands, (SELECT count(*)::int FROM site_reels WHERE brand_id IS NOT NULL) linked");
    expect(result.rows[0]).toEqual({ brands: 1, linked: 1 });
  });
});