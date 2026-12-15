import { describe, expect, it } from "vitest";
import { friendlyMetaError } from "../src/lib/meta/errors";

describe("friendlyMetaError", () => {
  it("asks to reconnect on code 190", () => expect(friendlyMetaError({ code: 190 }).reconnect).toBe(true));
  it("says Meta is busy when rate limited", () => expect(friendlyMetaError({ code: 17 }).message).toBe("Meta is busy, try again in a few minutes."));
  it("explains missing permission", () => expect(friendlyMetaError({ code: 200 }).title).toBe("Missing permission"));
  it("explains a disabled ad account", () => expect(friendlyMetaError({ code: 100, message: "Ad account is disabled" }).title).toBe("Ad account disabled"));
  it("explains a budget below the minimum", () => expect(friendlyMetaError({ code: 100, message: "Budget is too low", error_user_msg: "Your budget must be at least $1.00" }).title).toBe("Budget below Meta's minimum"));
  it("keeps Meta's raw wording out of the message and only in details", () => {
    const f = friendlyMetaError({ code: 100, message: "(#100) Tried accessing nonexisting field (end_time)" });
    expect(f.message).not.toContain("#100");
    expect(f.details).toBe("(#100) Tried accessing nonexisting field (end_time) · code 100");
  });
  it("does not ask to reconnect for other errors", () => expect(friendlyMetaError({ code: 100 }).reconnect).toBe(false));
});
