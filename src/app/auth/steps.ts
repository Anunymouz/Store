import type { Role } from "@prisma/client";
import type { AuthStep } from "@/lib/auth/card";
import { lookup } from "@/lib/lookup";

/** Pure helpers for the auth card's URL contract (`?auth=<step>&next=…`), its flow cookie and its copy. */

export { parseStep, type AuthStep } from "@/lib/auth/card";

/** Params the card owns; everything else in the URL belongs to the page underneath. */
const CARD_PARAMS = new Set(["auth", "next", "error", "notice"]);

type SearchParams = Record<string, string | string[] | undefined>;

/** The page under the card (path + its own query), without the card's params. */
export function hereFrom(segments: string[] | undefined, sp: SearchParams): string {
  const path = "/" + (segments ?? []).map(encodeURIComponent).join("/");
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (CARD_PARAMS.has(k) || v === undefined) continue;
    for (const one of Array.isArray(v) ? v : [v]) q.append(k, one);
  }
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

/** `here` with the card opened on `step`. `here` must already be a safe same-site path. */
export function stepUrl(here: string, step: AuthStep, extra: { next?: string | null; error?: string; notice?: string }): string {
  const [path, query = ""] = here.split("?", 2);
  const q = new URLSearchParams(query);
  q.set("auth", step);
  if (extra.next) q.set("next", extra.next);
  if (extra.error) q.set("error", extra.error);
  if (extra.notice) q.set("notice", extra.notice);
  return `${path}?${q.toString()}`;
}

/**
 * Where closing the card goes. When a guard opened it for this very page (`next` is the same path), staying
 * would only reopen it, so closing goes home instead.
 */
export function closeHref(here: string, next: string | null): string {
  if (next && next.split(/[?#]/, 1)[0] === here.split("?", 1)[0]) return "/";
  return here;
}

/** "ama@example.com" → "a•••@example.com". */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1 || at === email.length - 1) return "your email";
  return `${email[0]}•••${email.slice(at)}`;
}

export type Flow = { kind: "signin" } | { kind: "reset" } | { kind: "signup"; role: Role };
const ROLES: Role[] = ["BUYER", "SELLER", "IMPORTER"];

/** The `nd_auth_flow` cookie: which flow the code step finishes. */
export function parseFlow(raw: string | undefined): Flow | null {
  if (raw === "signin" || raw === "reset") return { kind: raw };
  const m = /^signup:([A-Z]+)$/.exec(raw ?? "");
  const role = ROLES.find((r) => r === m?.[1]);
  return role ? { kind: "signup", role } : null;
}

export const flowValue = (f: Flow): string => (f.kind === "signup" ? `signup:${f.role}` : f.kind);

const MESSAGES: Record<string, string> = {
  wrong_credentials: "Email or password is wrong.",
  invalid_code: "That code didn't work. Check it or ask for a new one.",
  rate_limited: "Too many tries. Wait a few minutes and try again.",
  oauth_failed: "Google or Apple sign-in didn't work. Try again or use email.",
  invalid_email: "Enter an email address, like ama@example.com.",
  too_short: "Use at least 8 characters for your password.",
  too_common: "That password is too easy to guess. Try a longer phrase.",
  too_long: "That password is too long. Use up to 1,024 characters.",
  invalid_role: "Choose what brings you to Needam.",
  invalid_name: "Enter your name (2 to 60 characters).",
};

/** Friendly copy for a service error code (own keys only). */
export const authMessage = (code: unknown): string | undefined => lookup(MESSAGES, code);

const NOTICES: Record<string, string> = {
  resend: "Enter your password again and we'll send a new code.",
  resent: "We sent a new code.",
};

export const authNotice = (code: unknown): string | undefined => lookup(NOTICES, code);

/** The client IP for rate limits: first `x-forwarded-for` hop, else `x-real-ip`. */
export function clientIp(h: Headers): string | undefined {
  const first = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first || h.get("x-real-ip")?.trim() || undefined;
}
