import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { frameWords, type TextFrame } from "@/lib/stillframe/frame-text";

export default defineTool({
  name: "list_ad_copy",
  title: "Read ad copy",
  description: "Read each frame's headline and subline (as shown at the ad's main size) for an ad you can access, with frame ids for editing. Sizes showing different words are listed under other_sizes.",
  inputSchema: { ad_id: z.string().uuid().describe("Ad ID from list_ads.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ ad_id }, ctx) => {
    const db = supabaseForUser(ctx);
    const [{ data: project }, { data, error }] = await Promise.all([
      db.from("projects").select("primary_format, formats").eq("id", ad_id).maybeSingle(),
      db.from("frames").select("id, sort_order, headline, subline, format_overrides").eq("project_id", ad_id).order("sort_order"),
    ]);
    if (error) return { isError: true, content: [{ type: "text", text: error.message }] };
    const main = (project?.primary_format as string | undefined) ?? "9:16";
    const sizes = ((project?.formats as string[] | null) ?? []).filter((f) => f !== main);
    // Same resolver as the editor: the main size's words, plus any size that shows different words.
    const frames = (data ?? []).map((f) => {
      const row = f as unknown as TextFrame;
      const words = frameWords(row, main);
      const other = Object.fromEntries(sizes.map((s) => [s, frameWords(row, s)]).filter(([, w]) => JSON.stringify(w) !== JSON.stringify(words)));
      return { frame_id: f.id, position: f.sort_order + 1, ...words, ...(Object.keys(other).length ? { other_sizes: other } : {}) };
    });
    return { content: [{ type: "text", text: frames.length ? JSON.stringify(frames, null, 2) : "No frames found, or you cannot access this ad." }], structuredContent: { frames } };
  },
});
