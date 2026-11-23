import { headers } from "next/headers";
import { redirect, unauthorized } from "next/navigation";
import type { Role, User } from "@prisma/client";
import { AUTH_STEP_HEADER, type AuthStep } from "@/lib/auth/card";
import { currentUser } from "@/lib/auth/session";

/**
 * Where a guard sends the visitor: the page itself with `?auth=<kind>&next=<safe next>`, so the auth card
 * opens in place. With no safe `next` it is home (`/?auth=<kind>`). Pure, so it can be unit-tested.
 */
export function authRedirectUrl(kind: "signin" | "role", next: string | null): string {
  const safe = safeNext(next);
  if (!safe) return `/?auth=${kind}`;
  // Take the path from the raw string: URL normalisation would collapse dot-segments (e.g. "/a/..//x").
  const path = safe.split(/[?#]/, 1)[0];
  if (path.startsWith("//")) return `/?auth=${kind}`;
  return `${path}?auth=${kind}&next=${encodeURIComponent(safe)}`;
}

const SIGNED_OUT_STEPS: AuthStep[] = ["signin", "signup", "code", "reset"];

/** True when this request's URL already shows the auth card on one of these steps (set by src/proxy.ts). */
async function cardOpenOn(steps: AuthStep[]): Promise<boolean> {
  const step = (await headers()).get(AUTH_STEP_HEADER);
  return steps.some((s) => s === step);
}

/**
 * Sends the visitor to the auth card on this page. When the card is already open here, redirecting again
 * would loop, so the page itself stops with the 401 placeholder (src/app/unauthorized.tsx) under the card.
 */
async function toCard(kind: "signin" | "role", next: string | null): Promise<never> {
  if (await cardOpenOn(kind === "signin" ? SIGNED_OUT_STEPS : ["role"])) unauthorized();
  redirect(authRedirectUrl(kind, next));
}

/** Returns the signed-in user, or redirects to the page's own sign-in card (carrying `next`). Call inside Suspense. */
export async function requireUser(next?: string): Promise<User> {
  const user = await currentUser();
  if (!user) return toCard("signin", next ?? null);
  return user;
}

/** A signed-in user with no primary role is sent to the role card on the page itself. */
export async function requireRole(role: Role, next?: string): Promise<User> {
  const user = await requireUser(next);
  if (!user.primaryRole) return toCard("role", next ?? null);
  if (!user.roles.includes(role)) redirect("/");
  return user;
}

/**
 * Seller pages: SELLER or IMPORTER only. Signed-out users get the sign-in card; users with no primary role
 * get the role card; onboarded buyers go to /seller/start (carrying a safe `next`) to add the seller role.
 */
export async function requireSeller(next?: string): Promise<User> {
  const user = await requireUser(next);
  if (user.roles.includes("SELLER") || user.roles.includes("IMPORTER")) return user;
  if (!user.primaryRole) return toCard("role", next ?? null);
  const target = safeNext(next);
  redirect(target ? `/seller/start?next=${encodeURIComponent(target)}` : "/seller/start");
}

/** Only same-site relative paths are allowed as post-login targets (no open redirects, no /login loops). */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (/[\u0000-\u0020\u007f-\u009f\\]/.test(value)) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  let url: URL;
  try {
    url = new URL(value, "http://x");
  } catch {
    return null;
  }
  if (url.origin !== "http://x") return null;
  // Dot-segments can collapse to a protocol-relative path ("/.//evil.com" -> "//evil.com").
  if (url.pathname.startsWith("//")) return null;
  const rawPath = value.split(/[?#]/, 1)[0];
  if (/\/\.\.?(\/|$)/.test(rawPath)) return null;
  if (url.pathname === "/login" || url.pathname.startsWith("/login/")) return null;
  return value;
}
