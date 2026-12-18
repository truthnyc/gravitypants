import type { createStripeClient } from "@/lib/stripe.server";
import { COUPONS, type CouponKey } from "./plans-config";

type StripeClient = ReturnType<typeof createStripeClient>;

/**
 * Returns the coupon id for this payment environment, creating it from the plan file when missing.
 * `available` is false once the coupon has been used up or switched off.
 */
export async function ensureCoupon(stripe: StripeClient, key: CouponKey): Promise<{ id: string; available: boolean }> {
  const c = COUPONS[key];
  try {
    const found = await stripe.coupons.retrieve(c.id);
    return { id: found.id, available: found.valid };
  } catch (e) {
    const code = (e as { code?: string; raw?: { code?: string } })?.raw?.code ?? (e as { code?: string })?.code;
    if (code !== "resource_missing") throw e;
  }
  const prices = await stripe.prices.list({ lookup_keys: [c.priceId], limit: 1 });
  const price = prices.data[0];
  if (!price) throw new Error("That offer isn't available.");
  const product = typeof price.product === "string" ? price.product : price.product.id;
  const made = await stripe.coupons.create({
    id: c.id,
    name: c.name,
    amount_off: c.amountOff * 100,
    currency: "usd",
    duration: c.duration,
    ...(c.months != null ? { duration_in_months: c.months } : {}),
    ...(c.maxRedemptions != null ? { max_redemptions: c.maxRedemptions } : {}),
    applies_to: { products: [product] },
  });
  return { id: made.id, available: made.valid };
}
