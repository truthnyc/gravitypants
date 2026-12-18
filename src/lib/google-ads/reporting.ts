import { rangeDates } from "@/lib/meta/reporting";

export type ReportMetrics = { impressions?: string | number; clicks?: string | number; costMicros?: string | number; conversions?: string | number; conversionsValue?: string | number };
export function googleMetrics(raw: ReportMetrics) {
  const impressions = Number(raw.impressions ?? 0), clicks = Number(raw.clicks ?? 0);
  const spend = Number(raw.costMicros ?? 0) / 1_000_000;
  const conversions = Number(raw.conversions ?? 0), conversionValue = Number(raw.conversionsValue ?? 0);
  return { impressions, clicks, spend, conversions, conversionValue, ctr: impressions ? clicks / impressions * 100 : null, cpc: clicks ? spend / clicks : null, roas: spend ? conversionValue / spend : null };
}
export function googleReportQueries(range: string, today: string, from: string, to: string, campaignId: string | null) {
  const dates = rangeDates(range, today, from, to);
  const fields = "metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions, metrics.conversions_value";
  const window = `segments.date BETWEEN '${dates.since}' AND '${dates.until}'`;
  const filter = campaignId && /^\d{1,30}$/.test(campaignId) ? ` AND campaign.id = ${campaignId}` : "";
  return { ...dates,
    campaigns: `SELECT campaign.id, campaign.name, campaign.status, ${fields} FROM campaign WHERE ${window} ORDER BY metrics.cost_micros DESC`,
    daily: `SELECT segments.date, ${fields} FROM ${filter ? "campaign" : "customer"} WHERE ${window}${filter} ORDER BY segments.date`,
  };
}
export function totalGoogleMetrics(rows: ReportMetrics[]) {
  return googleMetrics(rows.reduce<{ impressions: number; clicks: number; costMicros: number; conversions: number; conversionsValue: number }>((t, m) => ({ impressions: t.impressions + Number(m.impressions ?? 0), clicks: t.clicks + Number(m.clicks ?? 0), costMicros: t.costMicros + Number(m.costMicros ?? 0), conversions: t.conversions + Number(m.conversions ?? 0), conversionsValue: t.conversionsValue + Number(m.conversionsValue ?? 0) }), { impressions: 0, clicks: 0, costMicros: 0, conversions: 0, conversionsValue: 0 }));
}