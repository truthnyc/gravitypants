import { describe, expect, it } from "vitest";
import { chunk, isExpiredExportFolder } from "@/lib/stillframe/export-cleanup";

const now = Date.parse("2026-12-22T03:00:00.000Z");

describe("export clean-up keeps finished files for 30 days", () => {
  it("keeps a folder made less than 30 days ago", () => {
    expect(isExpiredExportFolder("2026-11-23T03-00-00-000Z", now)).toBe(false);
    expect(isExpiredExportFolder("2026-12-21T10-20-30-123Z", now)).toBe(false);
  });
  it("removes a folder made 30 days ago or earlier", () => {
    expect(isExpiredExportFolder("2026-11-22T03-00-00-000Z", now)).toBe(true);
    expect(isExpiredExportFolder("2026-01-05T08-00-00-000Z", now)).toBe(true);
  });
  it("never removes a folder whose name is not a date", () => {
    expect(isExpiredExportFolder("brand-assets", now)).toBe(false);
    expect(isExpiredExportFolder("", now)).toBe(false);
  });
  it("splits folders into batches", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});
