import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { zodValidator } from "@tanstack/zod-adapter";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { startMetaConnect } from "@/lib/meta/meta.functions";
import { metaConnectIssue, metaConnectSearchSchema } from "@/lib/meta/meta";
import { MetaCard } from "@/components/meta/MetaCard";
import { GoogleAdsCard } from "@/components/channels/GoogleAdsCard";
import { googleAdsConnectIssue, googleAdsConnectSearchSchema } from "@/lib/google-ads/google-ads";
import { ShopifyChannel } from "@/components/channels/ShopifyConnectDialog";
import { KlaviyoChannel } from "@/components/channels/KlaviyoChannel";
import { ResultBanner } from "@/components/channels/ResultBanner";
import { toast } from "sonner";
import { TeamChannelsGate } from "@/components/channels/TeamChannelsGate";
import { CampaignMonitorChannel } from "@/components/channels/CampaignMonitorChannel";
import { ChannelGroup } from "@/components/channels/ChannelRow";
import { campaignMonitorStatusQuery, googleAdsStatusQuery, klaviyoStatusQuery, metaStatusQuery, shopifyStatusQuery } from "@/lib/channels/queries";
import { connectedSummary, renewalNotice } from "@/lib/channels/status";
export const Route = createFileRoute("/_authenticated/app/channels")({
  validateSearch: zodValidator(metaConnectSearchSchema.merge(googleAdsConnectSearchSchema).extend({ shopify: z.enum(["connected", "error", "expired"]).optional() })),
  head: () => ({ meta: [
    { title: "Channels — Gravity Pants" }, { name: "description", content: "Connect your Shopify store, Klaviyo, Campaign Monitor, Meta Ads and Google Ads accounts on the Team plan, and manage those connections." },
    { property: "og:title", content: "Channels — Gravity Pants" }, { property: "og:description", content: "Your Shopify, Klaviyo, Campaign Monitor, Meta Ads and Google Ads connections in one place, exclusively on Team." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  // Started early, never awaited: each row shows its own loading or error state, so one slow channel cannot hold the page back.
  loader: ({ context }) => { const c = context.queryClient; void c.prefetchQuery(shopifyStatusQuery()); void c.prefetchQuery(klaviyoStatusQuery()); void c.prefetchQuery(campaignMonitorStatusQuery()); void c.prefetchQuery(metaStatusQuery()); void c.prefetchQuery(googleAdsStatusQuery()); },
  component: () => <TeamChannelsGate><Channels /></TeamChannelsGate>,
  errorComponent: () => <main className="mx-auto max-w-[1280px] px-4 py-10" role="alert"><p>Couldn't load your channel connections. Reload the page to try again.</p></main>,
  notFoundComponent: () => <main className="mx-auto max-w-[1280px] px-4 py-10"><p>Channels not found.</p></main>,
});
function Channels() {
  const { meta, step, shopify, google, gstep } = Route.useSearch();
  const shop = useQuery(shopifyStatusQuery()), klaviyo = useQuery(klaviyoStatusQuery()), campaignMonitor = useQuery(campaignMonitorStatusQuery());
  const metaStatus = useQuery(metaStatusQuery()), googleStatus = useQuery(googleAdsStatusQuery());
  const [busy, setBusy] = useState(false);
  const check = (q: { isPending: boolean; isError: boolean }, connected: boolean) => ({ pending: q.isPending, failed: q.isError, connected });
  const summary = connectedSummary([check(shop, !!shop.data?.shop), check(klaviyo, !!klaviyo.data?.connected), check(campaignMonitor, !!campaignMonitor.data?.connected), check(metaStatus, !!metaStatus.data?.connected), check(googleStatus, !!googleStatus.data?.connected)]);
  const renew = renewalNotice([
    ...(metaStatus.data?.connected && (metaStatus.data.needsReconnect || metaStatus.data.missingPermissions) ? ["Meta Ads"] : []),
    ...(googleStatus.data?.connected && googleStatus.data.needsReconnect ? ["Google Ads"] : []),
  ]);
  // Shopify and Klaviyo status carry no role, so the role Google Ads reports for this workspace decides what their rows offer. Unknown keeps the button; the server still checks.
  const canManage = googleStatus.data?.canManage;
  const connect = useServerFn(startMetaConnect);
  // Counted once per return from Google, not on every later render of this page.
  useEffect(() => { if (google === "connected") window.__lovableEvents?.track?.("project.google_ads_connected", {}); }, [google]);
  const retry = async () => { setBusy(true); try { const r = await connect({ data: { workspaceId: getWorkspaceId(), origin: window.location.origin } }); if (r.ok) window.location.href = r.url; else toast.error(r.error); } catch { toast.error("Couldn't start. Try again."); } finally { setBusy(false); } };
  return <main className="mx-auto max-w-[1280px] px-4 md:px-6 pb-16 pt-6 sm:px-8 sm:pt-8">
    <h1 className="text-[22px] font-semibold">Channels</h1>
    <p className="mt-1 text-[14px] text-secondary-text">To send a reel, open it from <Link to="/app/reels" className="text-link hover:underline">Reels</Link>.</p>
    <p className="mb-5 mt-1 min-h-5 text-[13px] tabular-nums text-secondary-text" aria-live="polite" data-testid="channels-summary">{summary ?? <span className="sr-only">Checking your connections…</span>}</p>
    <div className="mb-5 space-y-3 empty:hidden">
      {renew && <div role="status" data-testid="channels-renew" className="rounded-sm border border-ap-amber/20 bg-ap-amber-soft p-4 text-[13px] text-foreground">{renew}</div>}
      {meta && <ResultBanner success={meta === "connected"} message={meta === "connected" ? "Meta Ads connected." : metaConnectIssue(meta, step)} step={step} onRetry={() => void retry()} busy={busy} />}
      {google && <ResultBanner success={google === "connected"} message={google === "connected" ? "Google Ads connected." : googleAdsConnectIssue(google, gstep)} />}
      {shopify && <ResultBanner success={shopify === "connected"} message={shopify === "connected" ? "Shopify store connected." : shopify === "expired" ? "Your Shopify sign-in expired. Connect your store again." : "Shopify didn't connect. Check your store address and try again."} onRetry={() => { document.getElementById("shopify-channel")?.scrollIntoView({ behavior: "smooth" }); document.querySelector<HTMLButtonElement>("#shopify-channel button")?.click(); }} />}
    </div>
    <div className="space-y-6">
      <ChannelGroup title="Store"><ShopifyChannel canManage={canManage} /></ChannelGroup>
      <ChannelGroup title="Email"><KlaviyoChannel canManage={canManage} /><CampaignMonitorChannel /></ChannelGroup>
      <ChannelGroup title="Ads"><MetaCard /><GoogleAdsCard /></ChannelGroup>
    </div>
  </main>;
}
