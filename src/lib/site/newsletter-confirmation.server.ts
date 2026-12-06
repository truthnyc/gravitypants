import { z } from "zod";
import { newsletterListEnvironmentKey, type NewsletterSource } from "./newsletter";

const payloadSchema = z.object({
  email: z.string().trim().email().max(255),
  source: z.enum(["popup", "footer", "aimante_popup", "aimante_footer"]),
  exp: z.number().int().positive(),
});

export const NEWSLETTER_CONFIRMATION_TTL_MS = 24 * 60 * 60 * 1000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const encodeBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const decodeBase64Url = (value: string) =>
  Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0));

async function signingKey(secret: string, usage: "sign" | "verify") {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(`newsletter-confirmation:${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

function configured(source: NewsletterSource) {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  const listId = process.env[newsletterListEnvironmentKey(source)];
  if (!secret || !listId) throw new Error("Newsletter confirmation is not configured.");
  return { secret, listId };
}

export async function createNewsletterConfirmation(
  email: string,
  source: NewsletterSource,
  origin: string,
) {
  const { secret } = configured(source);
  const body = encodeBase64Url(
    encoder.encode(
      JSON.stringify({ email, source, exp: Date.now() + NEWSLETTER_CONFIRMATION_TTL_MS }),
    ),
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    await signingKey(secret, "sign"),
    encoder.encode(body),
  );
  const token = `${body}.${encodeBase64Url(new Uint8Array(signature))}`;
  const confirmationUrl = new URL("/api/public/newsletter/confirm", origin);
  confirmationUrl.searchParams.set("token", token);
  return { token, confirmationUrl: confirmationUrl.toString() };
}

export async function verifyNewsletterConfirmation(token: string) {
  if (token.length > 4096) return null;
  const [body, suppliedSignature, extra] = token.split(".");
  if (!body || !suppliedSignature || extra) return null;
  try {
    const source = JSON.parse(decoder.decode(decodeBase64Url(body))) as { source?: NewsletterSource };
    if (!source.source || !["popup", "footer", "aimante_popup", "aimante_footer"].includes(source.source)) {
      return null;
    }
    const { secret } = configured(source.source);
    const valid = await crypto.subtle.verify(
      "HMAC",
      await signingKey(secret, "verify"),
      decodeBase64Url(suppliedSignature),
      encoder.encode(body),
    );
    if (!valid) return null;
    const parsed = payloadSchema.safeParse(JSON.parse(decoder.decode(decodeBase64Url(body))));
    if (!parsed.success || parsed.data.exp <= Date.now()) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

/** Called only after the recipient's signed confirmation link has passed verification. */
export async function addConfirmedNewsletterSubscriber(email: string, source: NewsletterSource) {
  const { listId } = configured(source);
  const apiKey = process.env["CAMPAIGN_MONITOR_API_KEY"];
  if (!apiKey) throw new Error("Subscriptions are not set up yet.");
  const response = await fetch(
    `https://api.createsend.com/api/v3.3/subscribers/${encodeURIComponent(listId)}.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${apiKey}:x`)}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        EmailAddress: email,
        Resubscribe: true,
        RestartSubscriptionBasedAutoresponders: true,
        ConsentToTrack: "Yes",
      }),
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok) {
    const detail = await response.text();
    console.error(`Campaign Monitor confirmed subscribe failed [${response.status}]: ${detail}`);
    throw new Error("We couldn't confirm your subscription. Please try again.");
  }
}
