import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const ANON_COOKIE = "aid";

/** Gives every visitor an anonymous id (used as actorKey while logged out). */
export function proxy(request: NextRequest) {
  const response = NextResponse.next();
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
