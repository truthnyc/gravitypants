import { BrandReelsList } from "@/components/channels/BrandReelsList";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { zodValidator } from "@tanstack/zod-adapter";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { getShopifyChannelStatus } from "@/lib/stillframe/brand-home.functions";
import { getKlaviyoStatus } from "@/lib/stillframe/klaviyo.functions";
import { startMetaConnect } from "@/lib/meta/meta.functions";
import { metaConnectIssue, metaConnectSearchSchema } from "@/lib/meta/meta";
import { MetaCard } from "@/components/meta/MetaCard";
import { ShopifyChannel } from "@/components/channels/ShopifyConnectDialog";
import { KlaviyoChannel } from "@/components/channels/KlaviyoChannel";
import { ResultBanner } from "@/components/channels/ResultBanner";
import { SendReelsList } from "@/components/channels/SendReelsList";
import { toast } from "sonner";
const shopQuery = () => queryOptions({ queryKey: ["channel-shopify", getWorkspaceId()], queryFn: () => getShopifyChannelStatus({ data: { workspaceId: getWorkspaceId() } }) });
const klaviyoQuery = () => queryOptions({ queryKey: ["channel-klaviyo", getWorkspaceId()], queryFn: () => getKlaviyoStatus({ data: { workspaceId: getWorkspaceId() } }) });
export const Route = createFileRoute("/_authenticated/app/channels")({
  validateSearch: zodValidator(metaConnectSearchSchema.extend({ shopify: z.enum(["connected", "error", "expired"]).optional() })),
  head: () => ({ meta: [
    { title: "Channels — Gravity Pants" }, { name: "description", content: "Connect Shopify, Klaviyo and Meta Ads, manage your accounts and send your reels." },
    { property: "og:title", content: "Channels — Gravity Pants" }, { property: "og:description", content: "Your Shopify, Klaviyo and Meta Ads connections in one place." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(shopQuery()), context.queryClient.ensureQueryData(klaviyoQuery())]); },
  component: Channels,
});
function Channels() {
  const { meta, step, shopify } = Route.useSearch();
  const shop = useSuspenseQuery(shopQuery()), klaviyo = useSuspenseQuery(klaviyoQuery());
  const [metaConnected, setMetaConnected] = useState(false), [busy, setBusy] = useState(false);
  const connect = useServerFn(startMetaConnect);
  const retry = async () => { setBusy(true); try { const r = await connect({ data: { workspaceId: getWorkspaceId(), origin: window.location.origin } }); if (r.ok) window.location.href = r.url; else toast.error(r.error); } catch { toast.error("Couldn't start. Try again."); } finally { setBusy(false); } };
  return <main className="mx-auto max-w-[1120px] px-4 pb-16 pt-6 sm:px-8 sm:pt-8">
    <h1 className="text-[22px] font-semibold">Channels</h1>
    <p className="mb-5 mt-1 text-[14px] text-secondary-text">Connect your store, email and ad accounts, and send reels to them.</p>
    <div className="mb-5 space-y-3">
      {meta && <ResultBanner success={meta === "connected"} message={meta === "connected" ? "Meta Ads connected." : metaConnectIssue(meta, step)} step={step} onRetry={() => void retry()} busy={busy} />}
      {shopify && <ResultBanner success={shopify === "connected"} message={shopify === "connected" ? "Shopify store connected." : shopify === "expired" ? "Your Shopify sign-in expired. Connect your store again." : "Shopify didn't connect. Check your store address and try again."} onRetry={() => { document.getElementById("shopify-channel")?.scrollIntoView({ behavior: "smooth" }); document.querySelector<HTMLButtonElement>("#shopify-channel button")?.click(); }} />}
    </div>
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <div id="shopify-channel"><ShopifyChannel shop={shop.data.shop} configured={shop.data.configured} loading={false} refresh={() => void shop.refetch()} /></div>
      <KlaviyoChannel connected={klaviyo.data.connected} accountName={klaviyo.data.connected ? klaviyo.data.accountName : null} loading={false} refresh={() => void klaviyo.refetch()} />
      <MetaCard onStatus={setMetaConnected} />
    </div>
    <SendReelsList shopify={!!shop.data.shop} klaviyo={klaviyo.data.connected} meta={metaConnected} />
    <BrandReelsList shop={shop.data.shop} klaviyo={klaviyo.data.connected} />
  </main>;
}
