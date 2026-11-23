import { generateCodeVerifier, generateState } from "arctic";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/guards";
import {
  OAUTH_NEXT_COOKIE,
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
  appBaseUrl,
  appleClient,
  callbackUrl,
  enabledProvider,
  flowCookieOptions,
  googleClient,
} from "@/lib/auth/oauth";

/** Starts Google/Apple sign-in: state (+ PKCE verifier or nonce) in short-lived cookies, then redirect. */
export async function GET(request: NextRequest, ctx: RouteContext<"/auth/[provider]/start">) {
  const provider = enabledProvider((await ctx.params).provider);
  if (!provider) return new NextResponse(null, { status: 404 });

  const redirectURI = callbackUrl(appBaseUrl(request.nextUrl.origin), provider);
  const state = generateState();
  const verifier = provider === "google" ? generateCodeVerifier() : generateState(); // Apple: nonce
  let url: URL;
  if (provider === "google") {
    url = googleClient(redirectURI).createAuthorizationURL(state, verifier, ["openid", "email", "profile"]);
  } else {
    url = appleClient(redirectURI).createAuthorizationURL(state, ["name", "email"]);
    url.searchParams.set("response_mode", "form_post");
    url.searchParams.set("nonce", verifier);
  }

  const store = await cookies();
  const opts = flowCookieOptions(provider);
  store.set(OAUTH_STATE_COOKIE, state, opts);
  store.set(OAUTH_VERIFIER_COOKIE, verifier, opts);
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (next) store.set(OAUTH_NEXT_COOKIE, next, opts);
  else store.delete({ name: OAUTH_NEXT_COOKIE, path: opts.path });

  return NextResponse.redirect(url);
}
