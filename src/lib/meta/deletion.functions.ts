import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const input = z.object({ code: z.string().max(100) });
const uuid = z.string().uuid();

/** Public by confirmation code: returns no Meta identity, workspace or asset details. */
export const getMetaDeletionStatus = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => input.parse(data))
  .handler(async ({ data }) => {
    if (!uuid.safeParse(data.code).success) return { found: false as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("meta_deletion_requests")
      .select("status, requested_at, completed_at")
      .eq("confirmation_code", data.code)
      .maybeSingle();
    if (error) {
      console.error("Meta deletion status lookup failed", error.message);
      throw new Error("The deletion status couldn't be loaded. Try again.");
    }
    if (!row) return { found: false as const };
    return { found: true as const, status: row.status, requestedAt: row.requested_at, completedAt: row.completed_at };
  });
