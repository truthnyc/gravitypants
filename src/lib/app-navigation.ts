import { fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
/** Shared signed-in sections and old-link mapping; query strings and fragments stay intact. */
export const APP_NAV = [
  { label: "Reels", to: "/app/reels" },
  { label: "Brand kit", to: "/app/brand" },
  { label: "Channels", to: "/app/channels" },
  { label: "Results", to: "/app/results" },
] as const;
export function appNavActive(path: string, to: string): boolean {
  if (to === "/app/reels") return path === to || path.startsWith("/app/reel/") || path.startsWith("/app/ad/") || path.startsWith("/app/new") || path.startsWith("/app/templates");
  return path === to || path.startsWith(`${to}/`);
}
export function legacyAppDestination(href: string): string {
  const u = new URL(href, "https://navigation.invalid");
  const redirects: Record<string, { path: string; tab?: string }> = {
    "/app/ads": { path: "/app/reels" }, "/app/exports": { path: "/app/reels", tab: "exports" },
    "/app/brand-home": { path: "/app/channels" }, "/app/stats": { path: "/app/results", tab: "organic" },
    "/app/meta-ads": { path: "/app/results", tab: "meta" },
  };
  const destination = redirects[u.pathname];
  if (!destination) return `${u.pathname}${u.search}${u.hash}`;
  u.pathname = destination.path;
  if (destination.tab) u.searchParams.set("tab", destination.tab);
  return `${u.pathname}${u.search}${u.hash}`;
}
export const resultsTabKey = (userId: string) => `gp-results-tab:${userId}`;
export const resultsTab = (tab: unknown): "organic" | "meta" | "google" => tab === "google" ? "google" : tab === "meta" ? "meta" : "organic";
const urlText = z.union([z.string(), z.number()]).transform(String);
export const resultsSearchSchema = z.object({
  tab: fallback(z.string(), "").default(""),
  range: fallback(urlText, "28").default("28"),
  campaign: fallback(urlText, "").default(""),
  googleCampaign: fallback(urlText, "").default(""),
  from: fallback(z.string(), "").default(""),
  to: fallback(z.string(), "").default(""),
});
