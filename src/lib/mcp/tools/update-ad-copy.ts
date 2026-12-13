import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { setFrameText, type TextFrame } from "@/lib/stillframe/frame-text";

export default defineTool({
  name: "update_ad_copy",
  title: "Edit ad copy",
  description: "Change the headline and/or subline text of one frame in an ad you can edit, at the ad's main size and every size sharing its words. Styling is kept. Use list_ad_copy first.",
  inputSchema: {
    frame_id: z.string().uuid(),
    headline: z.string().max(200).optional().describe("New headline text."),
    subline: z.string().max(300).optional().describe("New subline text."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ frame_id, headline, subline }, ctx) => {
    if (headline === undefined && subline === undefined) return { isError: true, content: [{ type: "text", text: "Give a headline or subline." }] };
    const db = supabaseForUser(ctx);
    const { data: f, error } = await db.from("frames").select("headline, subline, format_overrides, project_id").eq("id", frame_id).maybeSingle();
    if (error || !f) return { isError: true, content: [{ type: "text", text: "Frame not found or not accessible." }] };
    const { data: project } = await db.from("projects").select("primary_format, formats").eq("id", f.project_id).maybeSingle();
    const main = (project?.primary_format as string | undefined) ?? "9:16";
    const sizes = (project?.formats as string[] | null) ?? [];
    // Same writer as the editor: base, main size and sizes sharing its words change together.
    let next = { headline: f.headline, subline: f.subline, format_overrides: f.format_overrides } as unknown as TextFrame;
    if (headline !== undefined) next = setFrameText({ ...next, headline: next.headline ?? {} }, main, main, "headline", headline, sizes);
    if (subline !== undefined) next = setFrameText({ ...next, subline: next.subline ?? { keep_under_headline: true } }, main, main, "subline", subline, sizes);
    const patch = { headline: next.headline ?? null, subline: next.subline ?? null, format_overrides: next.format_overrides ?? {} };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: saved, error: e2 } = await db.from("frames").update(patch as any).eq("id", frame_id).select("id");
    if (e2 || !saved?.length) return { isError: true, content: [{ type: "text", text: e2?.message ?? "You cannot edit this ad." }] };
    return { content: [{ type: "text", text: "Copy updated." }] };
  },
});
