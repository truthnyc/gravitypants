import { describe, expect, it } from "vitest";
import { canFinishShare, initialShareTarget } from "@/lib/directory/share-form";

const customer = { locked: false, busy: false, show: true, target: "", hasTargetBrand: false, name: "", category: "", alreadyShared: false, agreed: false, validName: false };

describe("Share form completion", () => {
  it("starts a new customer reel on the workspace brand page without a staff picker", () => {
    expect(initialShareTarget([], null, false)).toBe("");
  });
  it("keeps a new staff reel's page selection empty until selected", () => {
    expect(initialShareTarget([{ id: "brand-a" }], null, false)).toBe("__none");
  });
  it("preserves an existing selected staff brand page", () => {
    expect(initialShareTarget([{ id: "brand-a" }], "brand-a", true)).toBe("brand-a");
    expect(initialShareTarget([], "workspace-brand", true)).toBe("");
  });
  it("allows Done without optional brand details or publishing permission", () => {
    expect(canFinishShare({ ...customer, show: false, target: "__none" })).toBe(true);
  });
  it("requires brand name and category when sharing", () => {
    const permission = { ...customer, agreed: true, validName: true };
    expect(canFinishShare({ ...permission, category: "Home & Living" })).toBe(false);
    expect(canFinishShare({ ...permission, name: "North Star" })).toBe(false);
    expect(canFinishShare({ ...permission, name: "North Star", category: "Home & Living" })).toBe(true);
  });
  it("requires permission and a full name for a first publication", () => {
    const details = { ...customer, name: "North Star", category: "Home & Living" };
    expect(canFinishShare({ ...details, validName: true })).toBe(false);
    expect(canFinishShare({ ...details, agreed: true })).toBe(false);
    expect(canFinishShare({ ...details, agreed: true, validName: true })).toBe(true);
  });
  it("allows already-shared details to be saved without renewed permission", () => {
    expect(canFinishShare({ ...customer, hasTargetBrand: true, alreadyShared: true })).toBe(true);
  });
  it("retains staff page selection and locked or busy guards", () => {
    expect(canFinishShare({ ...customer, target: "__none", hasTargetBrand: true, agreed: true, validName: true })).toBe(false);
    expect(canFinishShare({ ...customer, show: false, locked: true })).toBe(false);
    expect(canFinishShare({ ...customer, show: false, busy: true })).toBe(false);
  });
});