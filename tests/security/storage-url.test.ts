import { describe, expect, it } from "vitest";
import { isOwnStorageUrl } from "@/lib/site/storage-url";

const base = "https://abc.supabase.co";

describe("brand share picture source", () => {
  it("accepts files in the project's own storage", () => {
    expect(isOwnStorageUrl("https://abc.supabase.co/storage/v1/object/sign/brand-assets/ws/logo.png?token=x", base)).toBe(true);
  });
  it("refuses any other address a member could save", () => {
    for (const u of ["https://evil.example/logo.png", "https://abc.supabase.co.evil.example/storage/v1/object/x", "https://abc.supabase.co/rest/v1/profiles", "http://abc.supabase.co/storage/v1/object/x", "https://169.254.169.254/latest", "not a url", "", null]) {
      expect(isOwnStorageUrl(u, base)).toBe(false);
    }
  });
});
