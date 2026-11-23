import { cache } from "react";
import type { Role } from "@prisma/client";
import { currentUser } from "@/lib/auth/session";

/**
 * Spec §3.1 (founder decision): the home page's "What buyers need" boards are for signed-in sellers and
 * importers only. Always computed on the server from the session user's roles, never from a client flag.
 */
export function seesBuyerDemand(roles: readonly Role[] | null | undefined): boolean {
  return roles?.some((r) => r === "SELLER" || r === "IMPORTER") ?? false;
}

/** The session user, looked up once per request however many boundaries ask. Call inside Suspense. */
export const viewer = cache(currentUser);
