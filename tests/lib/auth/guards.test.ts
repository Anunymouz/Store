import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/auth/guards";

describe("safeNext", () => {
  it.each(["//x", "/\\x", "/\t/x", "/%09/x".replace("%09", "\t"), "https://x", "javascript:alert(1)", "/login", "/login/verify", "/login?next=/", "/a b", "", "x"])(
    "rejects %j",
    (v) => expect(safeNext(v)).toBeNull(),
  );
  it("rejects non-strings", () => expect(safeNext(undefined)).toBeNull());
  it("keeps a valid path", () => expect(safeNext("/seller/feed?a=1")).toBe("/seller/feed?a=1"));
  it("keeps encoded percent sequences literally", () => expect(safeNext("/%09/x")).toBe("/%09/x"));
});
