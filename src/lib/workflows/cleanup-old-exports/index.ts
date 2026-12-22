import { createWorkflow } from "@lovable.dev/workflows-sdk";
import { chunk } from "@/lib/stillframe/export-cleanup";
import { findExpiredExportFolders, removeExportFolders } from "@/lib/stillframe/export-cleanup.server";

async function findExpired() {
  const nowMs = Date.now();
  return { nowMs, folders: await findExpiredExportFolders(nowMs) };
}

export const cleanupOldExports = createWorkflow({
  id: "cleanup-old-exports",
  version: "v1",
  description: "Deletes finished export files that are more than 30 days old.",
}).handler(async (ctx) => {
  const found = await ctx.step("find-expired-exports", () => findExpired(), {
    timeout: 300000,
    meta: {
      title: "Find expired exports",
      description: `Looks through every workspace's saved exports for ones made more than 30 days ago.
- Only export folders are checked; photos, logos and other uploads are never touched.
- An export made less than 30 days ago is kept.
- Stops at 2,000 expired exports; the rest are picked up the next day.`,
    },
  });
  const batches = chunk(found.folders, 25).map((folders, i) => ({ id: String(i), folders }));
  const counts = await Promise.all(batches.map((batch) =>
    ctx.step(`remove-expired-${batch.id}`, () => removeExportFolders(batch.folders, found.nowMs), {
      timeout: 300000,
      meta: {
        title: "Delete expired exports",
        description: "Permanently deletes the MP4 and GIF files of up to 25 expired exports, after checking again that each one is more than 30 days old.",
        group: { id: "expired-export-batches", label: "Expired export batches" },
      },
    }),
  ));
  const removed = counts.reduce((sum, n) => sum + n, 0);
  return { expired: found.folders.length, removed };
});
