import { describe, expect, it } from "vitest";
import { DEFAULT_HERO, heroCopy } from "@/lib/site/homepage";

describe("Home banner empty fields", () => {
  it("shows every field the default banner fills in", () => {
    const copy = heroCopy(DEFAULT_HERO);
    expect(copy.showAnnouncement).toBe(true);
    expect(copy.hasHeadline).toBe(true);
    expect(copy.lede).toBe(DEFAULT_HERO.lede);
    expect(copy.showActions).toBe(true);
    expect(copy.note).toBe(DEFAULT_HERO.note);
  });

  it("hides a field whose text is empty or only spaces", () => {
    const copy = heroCopy({
      ...DEFAULT_HERO,
      announcement: "   ",
      announcementLink: "",
      line1: "",
      line2: "  ",
      lede: " ",
      primary: "",
      secondary: "   ",
      note: "",
    });
    expect(copy.showAnnouncement).toBe(false);
    expect(copy.hasHeadline).toBe(false);
    expect(copy.lede).toBe("");
    expect(copy.showActions).toBe(false);
    expect(copy.note).toBe("");
  });

  it("keeps the announcement when only its link text is filled in", () => {
    const copy = heroCopy({ ...DEFAULT_HERO, announcement: "", announcementLink: "Read the notes" });
    expect(copy.showAnnouncement).toBe(true);
    expect(copy.announcement).toBe("");
    expect(copy.announcementLink).toBe("Read the notes");
  });

  it("shows just the button that still has a label", () => {
    const copy = heroCopy({ ...DEFAULT_HERO, primary: "", secondary: "Watch examples" });
    expect(copy.showActions).toBe(true);
    expect(copy.primary).toBe("");
    expect(copy.secondary).toBe("Watch examples");
  });
});
