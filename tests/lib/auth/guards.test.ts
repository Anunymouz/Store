import { beforeEach, describe, expect, it, vi } from "vitest";
import { currentUser } from "@/lib/auth/session";
import { requireSeller, safeNext } from "@/lib/auth/guards";

vi.mock("@/lib/auth/session", () => ({ currentUser: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

describe("requireSeller", () => {
  const as = (u: object | null) => vi.mocked(currentUser).mockResolvedValue(u as never);
  beforeEach(() => vi.mocked(currentUser).mockReset());

  it("sends an onboarded buyer to /seller/start with the safe next path", async () => {
    as({ roles: ["BUYER"], primaryRole: "BUYER" });
    await expect(requireSeller("/listings/new")).rejects.toThrow("REDIRECT:/seller/start?next=%2Flistings%2Fnew");
  });
  it("drops an unsafe next", async () => {
    as({ roles: ["BUYER"], primaryRole: "BUYER" });
    await expect(requireSeller("//evil.com")).rejects.toThrow("REDIRECT:/seller/start");
  });
  it("sends a user with no primary role to onboarding", async () => {
    as({ roles: ["BUYER"], primaryRole: null });
    await expect(requireSeller("/listings/new")).rejects.toThrow("REDIRECT:/onboarding");
  });
  it("lets sellers and importers through", async () => {
    as({ roles: ["BUYER", "SELLER"], primaryRole: "BUYER" });
    await expect(requireSeller("/x")).resolves.toBeDefined();
    as({ roles: ["IMPORTER"], primaryRole: "IMPORTER" });
    await expect(requireSeller("/x")).resolves.toBeDefined();
  });
});

describe("safeNext", () => {
  it.each(["//x", "/\\x", "/\t/x", "/%09/x".replace("%09", "\t"), "https://x", "javascript:alert(1)", "/login", "/login/verify", "/login?next=/", "/a b", "", "x"])(
    "rejects %j",
    (v) => expect(safeNext(v)).toBeNull(),
  );
  it("rejects non-strings", () => expect(safeNext(undefined)).toBeNull());
  it("keeps a valid path", () => expect(safeNext("/seller/feed?a=1")).toBe("/seller/feed?a=1"));
  it("keeps encoded percent sequences literally", () => expect(safeNext("/%09/x")).toBe("/%09/x"));
});
