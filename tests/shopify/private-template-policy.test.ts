import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const db = new PGlite();
const shared = "11111111-1111-4111-8111-111111111111";
const assigned = "22222222-2222-4222-8222-222222222222";
beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE TYPE public.app_role AS ENUM ('admin');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
    CREATE FUNCTION public.has_role(uuid, app_role) RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('test.staff', true) = 'true' $$;
    CREATE FUNCTION public.is_workspace_member(text) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE FUNCTION public.has_support_session(text) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql AS $$ SELECT string_to_array($1, '/') $$;
    CREATE TABLE public.workspace_members(user_id uuid);
    INSERT INTO public.workspace_members VALUES (auth.uid());
    CREATE TABLE public.templates(id uuid PRIMARY KEY, source text, status text, workspace_id uuid, created_by uuid, visibility text);
    CREATE TABLE storage.objects(bucket_id text, name text);
    GRANT USAGE ON SCHEMA public, auth, storage TO authenticated;
    GRANT SELECT ON public.templates, public.workspace_members, storage.objects TO authenticated;
    ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Read templates" ON public.templates FOR SELECT TO authenticated USING (true);
    CREATE POLICY "Signed-in users read system template art" ON storage.objects FOR SELECT TO authenticated USING (true);`);
  await db.exec(readFileSync("drizzle/migrations/0115_shopify_private_template_assignments.sql", "utf8"));
  await db.exec(`INSERT INTO public.templates(id,source,status,shopify_stores) VALUES
    ('${shared}','system','published','{}'),
    ('${assigned}','system','published','{client-a.myshopify.com}');
    INSERT INTO storage.objects VALUES ('media','system/templates/${shared}/preview.jpg'), ('media','system/templates/${assigned}/preview.jpg');`);
}, 30000);
beforeEach(async () => { await db.exec("RESET ROLE; SET test.staff = 'false'; SET ROLE authenticated;"); });
afterAll(async () => { await db.close(); });
describe("store-private templates stay out of website reads", () => {
  it("website members can read shared templates but not store-private ones", async () => {
    expect((await db.query<{ id: string }>("SELECT id FROM public.templates")).rows.map((r) => r.id)).toEqual([shared]);
  });
  it("website members cannot read or sign private template artwork", async () => {
    expect((await db.query<{ name: string }>("SELECT name FROM storage.objects")).rows.map((r) => r.name)).toEqual([`system/templates/${shared}/preview.jpg`]);
  });
  it("staff retain template and artwork access", async () => {
    await db.exec("SET test.staff = 'true';");
    expect((await db.query("SELECT id FROM public.templates")).rows).toHaveLength(2);
    expect((await db.query("SELECT name FROM storage.objects")).rows).toHaveLength(2);
  });
});