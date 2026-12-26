// One status read per channel. Each row and the page header share these, so a slow or failed channel only affects its own row.
import { queryOptions } from "@tanstack/react-query";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { getShopifyChannelStatus } from "@/lib/stillframe/brand-home.functions";
import { getKlaviyoStatus } from "@/lib/stillframe/klaviyo.functions";
import { getCampaignMonitorStatus } from "@/lib/campaign-monitor/channel.functions";
import { getMetaStatus } from "@/lib/meta/meta.functions";
import { getGoogleAdsStatus } from "@/lib/google-ads/google-ads.functions";

const input = () => ({ data: { workspaceId: getWorkspaceId() } });
export const shopifyStatusQuery = () => queryOptions({ queryKey: ["channel-shopify", getWorkspaceId()], queryFn: () => getShopifyChannelStatus(input()), retry: 1 });
export const klaviyoStatusQuery = () => queryOptions({ queryKey: ["channel-klaviyo", getWorkspaceId()], queryFn: () => getKlaviyoStatus(input()), retry: 1 });
export const campaignMonitorStatusQuery = () => queryOptions({ queryKey: ["channel-campaign-monitor", getWorkspaceId()], queryFn: () => getCampaignMonitorStatus(input()), retry: 1 });
export const metaStatusQuery = () => queryOptions({ queryKey: ["channel-meta", getWorkspaceId()], queryFn: () => getMetaStatus(input()), retry: 1 });
export const googleAdsStatusQuery = () => queryOptions({ queryKey: ["channel-google-ads", getWorkspaceId()], queryFn: () => getGoogleAdsStatus(input()), retry: 1 });
