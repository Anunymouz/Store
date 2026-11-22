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

/** Only same-site relative paths ("/x", not "//x" or "/\x") are allowed as post-login targets. */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  return value;
}
