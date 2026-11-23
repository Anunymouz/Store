import { afterEach, describe, expect, it, vi } from "vitest";
import { clientIp, trustConfig } from "@/lib/net/client-ip";

const h = (o: Record<string, string>) => new Headers(o);
const none = { hops: 0, realIp: false };

describe("clientIp", () => {
  it("no trusted source → undefined (no shared bucket), whatever the client sends", () => {
    expect(clientIp(h({}), none)).toBeUndefined();
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6", "x-real-ip": "5.6.7.8" }), none)).toBeUndefined();
  });
  it("x-real-ip is used only when trusted", () => {
    expect(clientIp(h({ "x-real-ip": "5.6.7.8" }), { hops: 0, realIp: true })).toBe("5.6.7.8");
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6", "x-real-ip": "5.6.7.8" }), { hops: 0, realIp: true })).toBe("5.6.7.8");
  });
  it("with 1 hop takes the right-most entry, ignoring a spoofed left-most one", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }), { hops: 1, realIp: false })).toBe("1.2.3.4");
  });
  it("with 2 hops takes the second from the right", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 1.2.3.4, 10.0.0.1" }), { hops: 2, realIp: false })).toBe("1.2.3.4");
  });
  it("a short or invalid chain falls back to x-real-ip only when trusted, else undefined", () => {
    const short = h({ "x-forwarded-for": "1.2.3.4", "x-real-ip": "5.6.7.8" });
    expect(clientIp(short, { hops: 2, realIp: true })).toBe("5.6.7.8");
    expect(clientIp(short, { hops: 2, realIp: false })).toBeUndefined();
    expect(clientIp(h({ "x-forwarded-for": "1.2.3.4, not an ip", "x-real-ip": "5.6.7.8" }), { hops: 1, realIp: false })).toBeUndefined();
    expect(clientIp(h({}), { hops: 1, realIp: false })).toBeUndefined();
  });
  it("rejects malformed values and accepts IPv6", () => {
    expect(clientIp(h({ "x-forwarded-for": "1.2.3.4, " }), { hops: 1, realIp: false })).toBeUndefined();
    expect(clientIp(h({ "x-real-ip": "<script>" }), { hops: 0, realIp: true })).toBeUndefined();
    expect(clientIp(h({ "x-forwarded-for": "2001:db8::1" }), { hops: 1, realIp: false })).toBe("2001:db8::1");
  });
});

describe("trustConfig", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reads TRUSTED_PROXY_HOPS and TRUST_X_REAL_IP, treating bad values as off", () => {
    vi.stubEnv("TRUSTED_PROXY_HOPS", "2");
    vi.stubEnv("TRUST_X_REAL_IP", "1");
    expect(trustConfig()).toEqual({ hops: 2, realIp: true });
    vi.stubEnv("TRUSTED_PROXY_HOPS", "-3");
    vi.stubEnv("TRUST_X_REAL_IP", "yes");
    expect(trustConfig()).toEqual({ hops: 0, realIp: false });
  });
  it("is the default for clientIp", () => {
    vi.stubEnv("TRUSTED_PROXY_HOPS", "1");
    vi.stubEnv("TRUST_X_REAL_IP", "");
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }))).toBe("1.2.3.4");
  });
  it("warns once per process in production when neither is set", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TRUSTED_PROXY_HOPS", "");
    vi.stubEnv("TRUST_X_REAL_IP", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fresh = await import("@/lib/net/client-ip");
    fresh.clientIp(h({}));
    fresh.clientIp(h({}));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("Per-IP rate limits are off: set TRUSTED_PROXY_HOPS or TRUST_X_REAL_IP.");
    warn.mockRestore();
  });
  it("does not warn outside production", async () => {
    vi.resetModules();
    vi.stubEnv("TRUSTED_PROXY_HOPS", "");
    vi.stubEnv("TRUST_X_REAL_IP", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    (await import("@/lib/net/client-ip")).clientIp(h({}));
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
