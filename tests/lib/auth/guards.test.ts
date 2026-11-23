import { beforeEach, describe, expect, it, vi } from "vitest";
import { currentUser } from "@/lib/auth/session";
import { authRedirectUrl, requireRole, requireSeller, requireUser, safeNext } from "@/lib/auth/guards";

vi.mock("@/lib/auth/session", () => ({ currentUser: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
  unauthorized: () => {
    throw new Error("UNAUTHORIZED");
  },
}));
const reqHeaders = new Headers();
vi.mock("next/headers", () => ({ headers: async () => reqHeaders }));
const cardOpen = (step: string | null) => (step ? reqHeaders.set("x-nd-auth-step", step) : reqHeaders.delete("x-nd-auth-step"));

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
  it("sends a user with no primary role to the role card on the page itself", async () => {
    as({ roles: ["BUYER"], primaryRole: null });
    await expect(requireSeller("/listings/new")).rejects.toThrow("REDIRECT:/listings/new?auth=role&next=%2Flistings%2Fnew");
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

describe("authRedirectUrl", () => {
  it("opens the sign-in card on the page itself", () => {
    expect(authRedirectUrl("signin", "/requests/new")).toBe("/requests/new?auth=signin&next=%2Frequests%2Fnew");
  });
  it("opens the role card the same way", () => {
    expect(authRedirectUrl("role", "/requests/new")).toBe("/requests/new?auth=role&next=%2Frequests%2Fnew");
  });
  it("drops an unsafe next and falls back to home", () => {
    expect(authRedirectUrl("signin", "//evil.com")).toBe("/?auth=signin");
    expect(authRedirectUrl("signin", null)).toBe("/?auth=signin");
    expect(authRedirectUrl("role", "/login?next=/")).toBe("/?auth=role");
  });
  it.each(["/.//evil.com", "/a/..//evil.com", "/inbox/..//evil.com"])("never yields a protocol-relative target for %s", (v) => {
    expect(safeNext(v)).toBeNull();
    expect(authRedirectUrl("signin", v)).toBe("/?auth=signin");
  });
  it("preserves and encodes a query string", () => {
    expect(authRedirectUrl("signin", "/listings?q=sofa&page=2")).toBe(
      "/listings?auth=signin&next=%2Flistings%3Fq%3Dsofa%26page%3D2",
    );
  });
});

describe("requireUser / requireRole", () => {
  const as = (u: object | null) => vi.mocked(currentUser).mockResolvedValue(u as never);
  beforeEach(() => {
    vi.mocked(currentUser).mockReset();
    cardOpen(null);
  });

  it.each(["signin", "signup", "code", "reset"])("signed out with the card already open (%s) stops without redirecting again", async (step) => {
    as(null);
    cardOpen(step);
    await expect(requireUser("/requests/new")).rejects.toThrow("UNAUTHORIZED");
  });
  it("signed out on the role card still goes to sign-in", async () => {
    as(null);
    cardOpen("role");
    await expect(requireUser("/requests/new")).rejects.toThrow("REDIRECT:/requests/new?auth=signin");
  });
  it("no primary role with the role card already open stops without redirecting again", async () => {
    as({ roles: [], primaryRole: null });
    cardOpen("role");
    await expect(requireRole("BUYER", "/requests/new")).rejects.toThrow("UNAUTHORIZED");
    await expect(requireSeller("/listings/new")).rejects.toThrow("UNAUTHORIZED");
  });

  it("signed out goes to ?auth=signin on the page", async () => {
    as(null);
    await expect(requireUser("/requests/new")).rejects.toThrow("REDIRECT:/requests/new?auth=signin&next=%2Frequests%2Fnew");
  });
  it("signed out with an unsafe or missing next goes to /?auth=signin", async () => {
    as(null);
    await expect(requireUser("//evil.com")).rejects.toThrow("REDIRECT:/?auth=signin");
    await expect(requireUser()).rejects.toThrow("REDIRECT:/?auth=signin");
  });
  it("requireRole sends a user with no primary role to ?auth=role", async () => {
    as({ roles: ["BUYER"], primaryRole: null });
    await expect(requireRole("BUYER", "/requests/new")).rejects.toThrow("REDIRECT:/requests/new?auth=role&next=%2Frequests%2Fnew");
  });
  it("requireRole sends an onboarded user without the role home", async () => {
    as({ roles: ["BUYER"], primaryRole: "BUYER" });
    await expect(requireRole("SELLER", "/x")).rejects.toThrow("REDIRECT:/");
  });
});
