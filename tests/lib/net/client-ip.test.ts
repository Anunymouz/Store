import { describe, expect, it } from "vitest";
import { clientIp } from "@/lib/net/client-ip";

const h = (o: Record<string, string>) => new Headers(o);

describe("clientIp", () => {
  it("with 0 trusted hops ignores x-forwarded-for entirely", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6" }), 0)).toBe("unknown");
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6", "x-real-ip": "5.6.7.8" }), 0)).toBe("5.6.7.8");
  });
  it("with 1 hop takes the right-most entry, ignoring a spoofed left-most one", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }), 1)).toBe("1.2.3.4");
  });
  it("with 2 hops takes the second from the right", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 1.2.3.4, 10.0.0.1" }), 2)).toBe("1.2.3.4");
  });
  it("falls back to x-real-ip, then unknown, when the chain is too short or missing", () => {
    expect(clientIp(h({ "x-forwarded-for": "1.2.3.4", "x-real-ip": "5.6.7.8" }), 2)).toBe("5.6.7.8");
    expect(clientIp(h({}), 1)).toBe("unknown");
    expect(clientIp(h({}), 0)).toBe("unknown");
  });
  it("rejects malformed values", () => {
    expect(clientIp(h({ "x-forwarded-for": "1.2.3.4, not an ip" }), 1)).toBe("unknown");
    expect(clientIp(h({ "x-forwarded-for": "1.2.3.4, " }), 1)).toBe("unknown");
    expect(clientIp(h({ "x-real-ip": "<script>" }), 0)).toBe("unknown");
    expect(clientIp(h({ "x-forwarded-for": "2001:db8::1" }), 1)).toBe("2001:db8::1");
  });
  it("reads TRUSTED_PROXY_HOPS, treating bad values as 0", () => {
    const old = process.env.TRUSTED_PROXY_HOPS;
    try {
      process.env.TRUSTED_PROXY_HOPS = "1";
      expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }))).toBe("1.2.3.4");
      process.env.TRUSTED_PROXY_HOPS = "-3";
      expect(clientIp(h({ "x-forwarded-for": "1.2.3.4" }))).toBe("unknown");
      delete process.env.TRUSTED_PROXY_HOPS;
      expect(clientIp(h({ "x-forwarded-for": "1.2.3.4" }))).toBe("unknown");
    } finally {
      if (old === undefined) delete process.env.TRUSTED_PROXY_HOPS;
      else process.env.TRUSTED_PROXY_HOPS = old;
    }
  });
});
