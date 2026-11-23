import { isIP } from "node:net";

/**
 * The client IP for per-IP rate limits, from a trusted source only.
 * TRUSTED_PROXY_HOPS (default 0) is how many proxies we run in front of the app, each appending to
 * x-forwarded-for. With 0, x-forwarded-for is ignored (any client can set it) and only x-real-ip is used.
 * With N > 0, the Nth entry from the RIGHT is the one our outermost proxy saw; anything to its left is
 * client-supplied. Falls back to x-real-ip, then "unknown". Malformed values are never used.
 */
export function clientIp(h: Headers, hops: number = trustedHops()): string {
  const valid = (v: string | undefined) => {
    const ip = v?.trim();
    return ip && isIP(ip) ? ip : undefined;
  };
  if (hops > 0) {
    const chain = (h.get("x-forwarded-for") ?? "").split(",");
    const fromChain = chain.length >= hops ? valid(chain[chain.length - hops]) : undefined;
    if (fromChain) return fromChain;
  }
  return valid(h.get("x-real-ip") ?? undefined) ?? "unknown";
}

function trustedHops(): number {
  const n = Number(process.env.TRUSTED_PROXY_HOPS ?? "0");
  return Number.isInteger(n) && n > 0 ? n : 0;
}
