import { beforeEach, describe, expect, it, vi } from "vitest";
import { allowCodeSend } from "@/lib/auth/codes";
import { resetDb } from "../helpers/db";

let reqHeaders = new Headers();
vi.mock("next/headers", () => ({
  headers: async () => reqHeaders,
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("next/server", () => ({ after: () => {} }));

const { authCtx } = await import("@/app/auth/request-context");

describe("authCtx without a trusted IP source", () => {
  beforeEach(async () => {
    await resetDb();
    vi.stubEnv("TRUSTED_PROXY_HOPS", "");
    vi.stubEnv("TRUST_X_REAL_IP", "");
  });

  it("has no ip, so different callers never share one per-IP bucket", async () => {
    // Two different clients, both sending untrusted headers.
    reqHeaders = new Headers({ "x-forwarded-for": "6.6.6.6", "x-real-ip": "7.7.7.7" });
    const a = await authCtx();
    reqHeaders = new Headers();
    const b = await authCtx();
    expect(a.ip).toBeUndefined();
    expect(b.ip).toBeUndefined();
    // More sends than the per-IP limit (10) from "unknown" callers: each email is still allowed, because
    // no shared per-IP key is charged; per-email limits still apply.
    for (let i = 0; i < 12; i++) {
      expect(await allowCodeSend(`user${i}@example.com`, i % 2 ? a.ip : b.ip)).toBe(true);
    }
    for (let i = 0; i < 3; i++) await allowCodeSend("same@example.com", a.ip);
    expect(await allowCodeSend("same@example.com", b.ip)).toBe(false);
  });
});
