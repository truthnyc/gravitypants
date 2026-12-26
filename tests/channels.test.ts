import { describe, expect, it } from "vitest";
import { channelIssues, formatLabel, missingMetaPermissions } from "@/lib/channels/labels";
import { pageAfter, decodeCursor, encodeCursor } from "@/lib/reels/query";
const selected = { needsReconnect: false, adAccountId: "act_1", pageId: "2", pixelId: "3" };
describe("channel attention rules", () => {
  it("requires reconnect for an invalid token", () => { expect(channelIssues({ ...selected, needsReconnect: true })).toEqual({ message: "Your Meta sign-in is no longer valid.", button: "Reconnect", action: "connect" }); });
  it("requires renewed access for missing permissions", () => { expect(channelIssues({ ...selected, missingPermissions: true })?.button).toBe("Reconnect and allow access"); });
  it("opens pickers when no pixel is selected", () => { expect(channelIssues({ ...selected, pixelId: null })).toEqual({ message: "No pixel selected. Choose one to track purchases.", button: "Choose a pixel", action: "edit" }); });
  it("opens setup when the Page or account is missing", () => { expect(channelIssues({ ...selected, pageId: null })?.button).toBe("Finish setup"); expect(channelIssues({ ...selected, adAccountId: null })?.button).toBe("Finish setup"); });
  it("keeps a complete connection green", () => { expect(channelIssues(selected)).toBeNull(); });
});
describe("send reels", () => {
  it("shows understandable labels for all five formats", () => { expect(["4:5", "1:1", "9:16", "5:4", "16:9"].map(formatLabel)).toEqual(["4:5 vertical", "1:1 square", "9:16 vertical", "5:4 landscape", "16:9 widescreen"]); });
  it("pages exactly 20 without losing rows", () => {
    const rows = Array.from({ length: 45 }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, created_at: "2026-12-08" }));
    const first = pageAfter(rows, "created_at", null, 20); expect(first).toHaveLength(20);
    const last = first.at(-1); if (!last) throw new Error("Missing first page");
    const second = pageAfter(rows, "created_at", decodeCursor(encodeCursor({ id: last.id, v: last.created_at })), 20);
    expect(second).toHaveLength(20); expect(new Set([...first, ...second].map((r) => r.id)).size).toBe(40);
  });
});

describe("Meta consent health", () => {
  it("requires the current connection grants without requiring later review scopes", () => {
    const required = ["ads_read", "business_management", "pages_show_list", "instagram_basic"].map((permission) => ({ permission, status: "granted" }));
    expect(missingMetaPermissions(required)).toBe(false);
    expect(missingMetaPermissions(required.slice(1))).toBe(true);
    expect(missingMetaPermissions([...required.slice(1), { permission: "ads_read", status: "declined" }])).toBe(true);
    expect(missingMetaPermissions(null)).toBe(false);
  });
});

import { connectedSummary, googleAdsDetail, metaBudgetLimit, metaDetail, renewalNotice } from "@/lib/channels/status";
import { budgetProblem } from "@/lib/meta/publish";
describe("Channels list wording and counts", () => {
  const c = (connected: boolean, o: { pending?: boolean; failed?: boolean } = {}) => ({ connected, pending: !!o.pending, failed: !!o.failed });
  it("counts connected channels out of five from real status", () => {
    expect(connectedSummary([c(true), c(false), c(true), c(false), c(false)])).toBe("2 of 5 connected");
    expect(connectedSummary([c(false), c(false), c(false), c(false), c(false)])).toBe("0 of 5 connected");
  });
  it("shows no number while any channel is still loading", () => { expect(connectedSummary([c(true), c(true), c(true), c(true), c(false, { pending: true })])).toBeNull(); });
  it("does not count a channel that failed to load as disconnected", () => { expect(connectedSummary([c(true), c(true), c(false), c(false), c(false, { failed: true })])).toBe("2 of 5 connected · 1 couldn't be checked"); });
  it("names each channel whose sign-in must be renewed in one notice", () => {
    expect(renewalNotice([])).toBeNull();
    expect(renewalNotice(["Meta Ads"])).toBe("Meta Ads needs you to sign in again. Use Reconnect below.");
    expect(renewalNotice(["Meta Ads", "Google Ads"])).toBe("Meta Ads and Google Ads need you to sign in again. Use Reconnect on each below.");
  });
  it("describes an empty Meta budget limit as blocking new ads, matching the publish rule", () => {
    expect(budgetProblem(10, null)).not.toBeNull();
    expect(metaBudgetLimit(null, "USD")).toBe("No daily budget limit set. New ads can't be published until the account owner sets one.");
    expect(metaBudgetLimit(20, "USD")).toMatch(/20\.00\/day$/);
    expect(metaBudgetLimit(null, "USD")).not.toContain("Not set");
  });
  it("shows the Meta ad account with the Instagram handle, and the Google Ads account with its ID", () => {
    expect(metaDetail("Aro Shoes", "aroshoes")).toBe("Aro Shoes · @aroshoes");
    expect(metaDetail("Aro Shoes", "@aroshoes")).toBe("Aro Shoes · @aroshoes");
    expect(googleAdsDetail({ id: "1234567890", name: "Aro" }, (id) => `${id.slice(0, 3)}-${id.slice(3, 6)}-${id.slice(6)}`)).toBe("Aro (123-456-7890)");
    expect(googleAdsDetail(null, String)).toBe("No ad account chosen");
  });
});
