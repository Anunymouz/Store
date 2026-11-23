import { beforeEach, describe, expect, it, vi } from "vitest";
import { currentUser } from "@/lib/auth/session";

vi.mock("@/lib/auth/session", () => ({ currentUser: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
  unauthorized: () => {
    throw new Error("UNAUTHORIZED");
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const { createRequestAction } = await import("@/app/requests/new/actions");

describe("createRequestAction", () => {
  const as = (u: object | null) => vi.mocked(currentUser).mockResolvedValue(u as never);
  beforeEach(() => vi.mocked(currentUser).mockReset());

  it("sends a signed-in user with no role to the role card", async () => {
    as({ id: "u1", roles: [], primaryRole: null });
    await expect(createRequestAction({}, new FormData())).rejects.toThrow("REDIRECT:/requests/new?auth=role&next=%2Frequests%2Fnew");
  });
  it("sends a signed-out visitor to the sign-in card", async () => {
    as(null);
    await expect(createRequestAction({}, new FormData())).rejects.toThrow("REDIRECT:/requests/new?auth=signin&next=%2Frequests%2Fnew");
  });
});
