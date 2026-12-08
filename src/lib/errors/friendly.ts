// One plain-language error shape for every connection (Meta, Shopify, Klaviyo, others).
// The short message and next step are shown; the provider's raw text is only ever shown behind "Details".
import { friendlyMetaError, type MetaErrorInfo } from "@/lib/meta/errors";

export type Service = "meta" | "shopify" | "klaviyo" | "other";
export type FriendlyError = { title: string; message: string; next: string; details: string | null; reconnect: boolean };

const NAME: Record<Service, string> = { meta: "Meta", shopify: "Shopify", klaviyo: "Klaviyo", other: "The service" };

export function friendlyError(service: Service, raw: unknown): FriendlyError {
  const details = raw == null ? null : typeof raw === "string" ? raw : raw instanceof Error ? raw.message : JSON.stringify(raw);
  if (service === "meta" && raw && typeof raw === "object" && !(raw instanceof Error)) {
    const m = friendlyMetaError(raw as MetaErrorInfo);
    return { title: m.title, message: m.message, next: m.reconnect ? "Reconnect Meta in Channels." : "Try again, or reconnect Meta in Channels.", details, reconnect: m.reconnect };
  }
  const text = (details ?? "").toLowerCase();
  const reconnect = /\b(401|unauthori[sz]ed|invalid (api )?key|token (expired|revoked))\b/.test(text);
  const busy = /\b(429|rate limit|too many)\b/.test(text);
  return {
    title: `${NAME[service]} couldn't save this change`,
    message: busy ? `${NAME[service]} is busy right now.` : reconnect ? `${NAME[service]} no longer accepts the saved connection.` : `${NAME[service]} couldn't save this change.`,
    next: busy ? "Try again in a few minutes." : `Try again, or reconnect ${NAME[service]} in Channels.`,
    details, reconnect,
  };
}
