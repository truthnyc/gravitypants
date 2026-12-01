import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { countryCode } from "@/lib/directory/visitor-context";

const opt = (n: number) => z.string().max(n).nullable();
/** Records one public page view, adding country/city from the hosting edge (never the browser) and the site host. */
export const recordPageView = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    visitor_id: z.string().min(1).max(100), session_id: z.string().min(1).max(100),
    path: z.string().min(1).max(300).startsWith("/"), referrer: opt(300),
    utm_source: opt(100), utm_medium: opt(100), utm_campaign: opt(150), device: z.enum(["mobile", "tablet", "desktop"]),
  }).parse(d))
  .handler(async ({ data }) => {
    const req = getRequest() as Request & { cf?: { country?: unknown; city?: unknown } };
    const cf = req.cf ?? {};
    const country = countryCode(cf.country ?? req.headers.get("cf-ipcountry"));
    const rawCity = typeof cf.city === "string" ? cf.city : req.headers.get("cf-ipcity");
    let city: string | null = null;
    try { city = rawCity ? decodeURIComponent(rawCity).slice(0, 120) : null; } catch { city = rawCity?.slice(0, 120) ?? null; }
    const host = (req.headers.get("x-forwarded-host") ?? new URL(req.url).host).replace(/^www\./, "").slice(0, 100);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (supabaseAdmin as any).from("page_views").insert({ ...data, country, city, host });
    return { ok: true };
  });
