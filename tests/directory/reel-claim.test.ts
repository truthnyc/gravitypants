import { describe, expect, it } from "vitest"
import { claimPath, embedSnippet, emailMatches, productsToSend, RIGHTS_WORDING, safeClaimReturn, sizeFromName } from "@/lib/directory/reel-claim"

describe("reel claim rules", () => {
  it("approval wording covers own store and channels", () => {
    expect(RIGHTS_WORDING).toContain("your own store and channels")
  })
  it("only the invited email can claim", () => {
    expect(emailMatches("Kenan@Mac.com ", ["kenan@mac.com"])).toBe(true)
    expect(emailMatches("other@mac.com", ["kenan@mac.com", null])).toBe(false)
    expect(emailMatches("", [""])).toBe(false)
  })
  it("copy path is fixed per invite so repeat claims never duplicate", () => {
    const a = claimPath("ws1", "inv1", "inv1/reel_1080x1350.gif")
    expect(a).toBe("ws1/claimed/inv1.gif")
    expect(claimPath("ws1", "inv1", "inv1/reel_1080x1350.gif")).toBe(a)
    expect(() => claimPath("ws1", "inv1", "x.png")).toThrow()
  })
  it("embed snippet keeps the reel's shape", () => {
    const s = embedSnippet("https://aimante.co", "r1", sizeFromName("x_1080x1350.gif"), "Reel")
    expect(s).toContain("https://aimante.co/embed/reel/r1")
    expect(s).toContain("padding-top:125%")
    expect(embedSnippet("https://aimante.co", "r1", { w: 1920, h: 1080 }, "R")).toContain("padding-top:56.25%")
  })
  it("accepts only own-store products and skips ones already added", () => {
    const r = productsToSend(["p1", "p2", "p3", "p1"], ["p1", "p2"], ["p2"])
    expect(r.send).toEqual(["p1"])
    expect(r.rejected).toEqual(["p3"])
  })
  it("returns only to a claim page after connecting", () => {
    expect(safeClaimReturn("/app/claim/0b0e5f4a-1111-2222-3333-444455556666")).not.toBeNull()
    expect(safeClaimReturn("https://evil.com")).toBeNull()
  })
})
