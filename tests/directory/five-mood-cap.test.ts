import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
const db = new PGlite();
beforeAll(async () => {
  await db.exec("CREATE TABLE public.moods(name text, kind text); INSERT INTO public.moods VALUES ('winter','season'),('gift','occasion'),('coastal','setting'); CREATE TABLE public.directory_reels(id int, moods text[]); CREATE TABLE public.site_reels(id int, moods text[]);");
  await db.exec(readFileSync("drizzle/migrations/0110_five_moods_per_reel.sql", "utf8"));
  for (const table of ["directory_reels", "site_reels"]) await db.exec(`CREATE TRIGGER reel_mood_cap BEFORE INSERT OR UPDATE OF moods ON public.${table} FOR EACH ROW EXECUTE FUNCTION public.reel_mood_cap();`);
}, 30000);
afterAll(async () => { await db.close(); });
it.each(["directory_reels", "site_reels"])("allows five moods plus other tag kinds on %s and rejects a sixth", async (table) => {
  await db.query(`INSERT INTO public.${table} VALUES (1, $1)`, [["calm", "cozy", "elegant", "bold", "natural", "gift", "winter", "coastal"]]);
  await expect(db.query(`UPDATE public.${table} SET moods=$1 WHERE id=1`, [["calm", "cozy", "elegant", "bold", "natural", "playful"]])).rejects.toThrow("at most 5 moods");
  expect((await db.query<{ n: number }>(`SELECT cardinality(moods) AS n FROM public.${table} WHERE id=1`)).rows[0]?.n).toBe(8);
});
