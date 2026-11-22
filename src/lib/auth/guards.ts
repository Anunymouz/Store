import { redirect } from "next/navigation";
import type { Role, User } from "@prisma/client";
import { currentUser } from "@/lib/auth/session";

/** Returns the signed-in user, or redirects to /login (carrying `next`). Call inside Suspense. */
export async function requireUser(next?: string): Promise<User> {
  const user = await currentUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

export async function requireRole(role: Role, next?: string): Promise<User> {
  const user = await requireUser(next);
  if (!user.roles.includes(role)) redirect("/");
  return user;
}

/**
 * Seller pages: SELLER or IMPORTER only. Signed-out users go to /login; users with no primary role
 * go to /onboarding; onboarded buyers go to /seller/start (carrying a safe `next`) to add the seller role.
 */
export async function requireSeller(next?: string): Promise<User> {
  const user = await requireUser(next);
  if (user.roles.includes("SELLER") || user.roles.includes("IMPORTER")) return user;
  if (!user.primaryRole) redirect("/onboarding");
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
  if (url.pathname === "/login" || url.pathname.startsWith("/login/")) return null;
  return value;
}
