import { pickGoogleAdsExport } from "./bulk-send";

export type GoogleBulkResult = { id: string; status: "processing" | "ready" | "skipped" | "failed"; message: string };
type Export = { kind: string; ratio: string; stamp: string; path: string };

/** Sequential requests reuse the normal workspace-checked, duplicate-safe sender. Never truncate a selection. */
export async function sendGoogleReels(ids: string[], load: (id: string) => Promise<Export[]>, send: (id: string, path: string) => Promise<{ ok: true; state: string } | { ok: false; error: string }>, update: (result: GoogleBulkResult, completed: number) => void) {
  const results: GoogleBulkResult[] = [];
  for (const id of [...new Set(ids)]) {
    let result: GoogleBulkResult;
    try {
      const file = pickGoogleAdsExport(await load(id));
      if (!file) result = { id, status: "skipped", message: "No supported MP4 in the newest export. Export this reel again." };
      else {
        const response = await send(id, file.path);
        result = response.ok
          ? { id, status: response.state === "ready" ? "ready" : "processing", message: response.state === "ready" ? "Already in Google Ads" : "Google is processing the video" }
          : { id, status: "failed", message: response.error };
      }
    } catch (error) {
      result = { id, status: "failed", message: error instanceof Error ? error.message : "Couldn't send this reel. Try again." };
    }
    results.push(result);
    update(result, results.length);
  }
  return results;
}
