import { isIP } from "node:net";

/**
 * The client IP for per-IP rate limits, from a trusted source only; `undefined` when there is none, so the
 * limiters skip the per-IP check (per-email limits still apply) instead of putting every unknown caller in
 * one shared bucket that anyone could fill.
 *
 * - TRUSTED_PROXY_HOPS=N (N > 0): we run N proxies that each append to x-forwarded-for, so the Nth entry from
 *   the RIGHT is the address our outermost proxy saw; entries to its left are client-supplied.
 * - TRUST_X_REAL_IP=1: our proxy sets x-real-ip (and strips the client's).
 * With neither, both headers are client-controlled and ignored. Values must pass `net.isIP`.
 */
export type IpTrust = { hops: number; realIp: boolean };

let warned = false;

export function trustConfig(): IpTrust {
  const n = Number(process.env.TRUSTED_PROXY_HOPS || "0");
  const hops = Number.isInteger(n) && n > 0 ? n : 0;
  const realIp = process.env.TRUST_X_REAL_IP === "1";
  if (!hops && !realIp && process.env.NODE_ENV === "production" && !warned) {
    warned = true;
    console.warn("Per-IP rate limits are off: set TRUSTED_PROXY_HOPS or TRUST_X_REAL_IP.");
  }
  return { hops, realIp };
}

const valid = (v: string | null | undefined): string | undefined => {
  const ip = v?.trim();
  return ip && isIP(ip) ? ip : undefined;
};

export function clientIp(h: Headers, trust: IpTrust = trustConfig()): string | undefined {
  if (trust.hops > 0) {
    const chain = (h.get("x-forwarded-for") ?? "").split(",");
    const fromChain = chain.length >= trust.hops ? valid(chain[chain.length - trust.hops]) : undefined;
    if (fromChain) return fromChain;
  }
  return trust.realIp ? valid(h.get("x-real-ip")) : undefined;
}
