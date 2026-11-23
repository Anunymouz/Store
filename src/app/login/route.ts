import { NextResponse, type NextRequest } from "next/server";
import { stepUrl } from "@/app/auth/steps";
import { safeNext } from "@/lib/auth/guards";

/** Old and shared deep links: `/login?next=…` opens the sign-in card over the home page (`/?auth=signin&next=<safe>`). */
export function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  return NextResponse.redirect(new URL(stepUrl("/", "signin", { next }), request.nextUrl.origin));
}
