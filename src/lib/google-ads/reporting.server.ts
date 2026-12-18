import { dateInZone } from "@/lib/meta/publish";
import { googleMetrics, googleReportQueries, totalGoogleMetrics, type ReportMetrics } from "./reporting";
import { searchGoogleAdsReport, type GoogleAdsAccess } from "./google-ads.server";

type Row = { customer?: { descriptiveName?: string; currencyCode?: string; timeZone?: string }; campaign?: { id?: string; name?: string; status?: string }; segments?: { date?: string }; metrics?: ReportMetrics };
export async function readGoogleReport(access: GoogleAdsAccess, input: { range: string; from: string; to: string; campaignId: string | null }) {
  const account = (await searchGoogleAdsReport<Row>(access, "SELECT customer.descriptive_name, customer.currency_code, customer.time_zone FROM customer"))[0]?.customer;
  if (!account?.currencyCode || !account.timeZone) throw new Error("Missing account details");
  const today = dateInZone(new Date().toISOString(), account.timeZone);
  const queries = googleReportQueries(input.range, today, input.from, input.to, input.campaignId);
  const [campaigns, daily] = await Promise.all([searchGoogleAdsReport<Row>(access, queries.campaigns), searchGoogleAdsReport<Row>(access, queries.daily)]);
  return { status: "ok" as const, today, since: queries.since, until: queries.until, updatedAt: new Date().toISOString(),
    account: { id: access.customerId, name: account.descriptiveName || "Google Ads", currency: account.currencyCode, timeZone: account.timeZone },
    totals: totalGoogleMetrics(daily.map((r) => r.metrics ?? {})),
    daily: daily.map((r) => ({ date: r.segments?.date ?? "", ...googleMetrics(r.metrics ?? {}) })),
    campaigns: campaigns.map((r) => ({ id: r.campaign?.id ?? "", name: r.campaign?.name ?? "Campaign", status: r.campaign?.status ?? "UNKNOWN", ...googleMetrics(r.metrics ?? {}) })),
  };
}