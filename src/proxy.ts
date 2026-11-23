import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_STEP_HEADER, parseStep } from "@/lib/auth/card";

export const ANON_COOKIE = "aid";

/**
 * Gives every visitor an anonymous id (used as actorKey while logged out), and tells guards whether this
 * URL already shows the auth card (`?auth=<step>`), so they do not redirect to the same URL again.
 */
export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(AUTH_STEP_HEADER);
  const step = parseStep(request.nextUrl.searchParams.get("auth"));
  if (step) requestHeaders.set(AUTH_STEP_HEADER, step);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (!request.cookies.get(ANON_COOKIE)) {
    response.cookies.set(ANON_COOKIE, crypto.randomUUID(), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 365 * 86_400,
      secure: process.env.NODE_ENV === "production",
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/|icons/|uploads/).*)"],
};
