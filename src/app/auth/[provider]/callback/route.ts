import { timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { ArcticFetchError, OAuth2RequestError, UnexpectedErrorResponseBodyError, UnexpectedResponseError } from "arctic";
import { errors } from "jose";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/guards";
import {
  OAUTH_COOKIES,
  OAUTH_FAILED_PATH,
  OAUTH_NEXT_COOKIE,
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
  appBaseUrl,
  appleClient,
  appleNameFromForm,
  callbackUrl,
  clientId,
  enabledProvider,
  googleClient,
  profileFromClaims,
  providerName,
  signInWithProvider,
  verifyIdToken,
  type ProviderSlug,
} from "@/lib/auth/oauth";
import { setSessionCookie } from "@/lib/auth/session";

/** Google returns with GET (query); Apple with a form_post POST. Any failure lands on the sign-in card. */
export async function GET(request: NextRequest, ctx: RouteContext<"/auth/[provider]/callback">) {
  const provider = enabledProvider((await ctx.params).provider);
  if (!provider) return new NextResponse(null, { status: 404 });
  const q = request.nextUrl.searchParams;
  return finish(request, provider, provider === "google" ? { state: q.get("state"), code: q.get("code"), error: q.get("error"), user: null } : null);
}

export async function POST(request: NextRequest, ctx: RouteContext<"/auth/[provider]/callback">) {
  const provider = enabledProvider((await ctx.params).provider);
  if (!provider) return new NextResponse(null, { status: 404 });
  let form: FormData | null = null;
  if (provider === "apple") form = await request.formData().catch(() => null);
  const field = (k: string) => {
    const v = form?.get(k);
    return typeof v === "string" ? v : null;
  };
  return finish(request, provider, form ? { state: field("state"), code: field("code"), error: field("error"), user: field("user") } : null);
}

class OAuthStepError extends Error {
  name = "OAuthStepError";
}

type Params = { state: string | null; code: string | null; error: string | null; user: string | null };

const sameString = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

async function finish(request: NextRequest, provider: ProviderSlug, params: Params | null) {
  const base = appBaseUrl(request.nextUrl.origin);
  const store = await cookies();
  const storedState = store.get(OAUTH_STATE_COOKIE)?.value;
  const verifier = store.get(OAUTH_VERIFIER_COOKIE)?.value;
  const next = safeNext(store.get(OAUTH_NEXT_COOKIE)?.value) ?? "/";
  for (const name of OAUTH_COOKIES) store.delete({ name, path: "/auth" });

  let target: string;
  try {
    if (!params) throw new OAuthStepError("wrong method");
    if (params.error) throw new OAuthStepError("provider error");
    if (!params.state || !storedState || !sameString(params.state, storedState)) throw new OAuthStepError("bad state");
    if (!params.code || !verifier) throw new OAuthStepError("missing code or verifier");

    const redirectURI = callbackUrl(base, provider);
    const tokens =
      provider === "google"
        ? await googleClient(redirectURI).validateAuthorizationCode(params.code, verifier)
        : await appleClient(redirectURI).validateAuthorizationCode(params.code);
    const name = providerName(provider);
    const claims = await verifyIdToken(name, tokens.idToken(), {
      clientId: clientId(provider),
      nonce: provider === "apple" ? verifier : undefined,
    });
    const profile = profileFromClaims(name, claims, provider === "apple" ? appleNameFromForm(params.user) : null);
    const result = await signInWithProvider(profile, {});
    await setSessionCookie(result.sessionToken);
    target = result.needsRole ? withRoleStep(next) : next;
  } catch (e) {
    console.error(`[oauth] ${provider} callback failed:`, describeFailure(e));
    target = OAUTH_FAILED_PATH;
  }
  // 303 so Apple's POST becomes a GET.
  return NextResponse.redirect(new URL(target, base), 303);
}

const { JOSEError } = errors;

/**
 * What may be logged: the error name always; the code for Prisma known errors; the message only for
 * our own step errors and Arctic/jose errors (they never carry the auth code, tokens or claims).
 * Prisma validation messages can echo query values, so they are never logged.
 */
function describeFailure(e: unknown): string {
  if (!(e instanceof Error)) return "unknown";
  if (e instanceof Prisma.PrismaClientKnownRequestError) return `${e.name} ${e.code}`;
  const safeMessage =
    e instanceof OAuthStepError ||
    e instanceof JOSEError ||
    e instanceof OAuth2RequestError ||
    e instanceof ArcticFetchError ||
    e instanceof UnexpectedResponseError ||
    e instanceof UnexpectedErrorResponseBodyError;
  return safeMessage ? `${e.name}: ${e.message}` : e.name;
}

/** Sends the user back to the same page with the role card open: `?auth=role&next=…`. */
function withRoleStep(next: string): string {
  const url = new URL(next, "http://x");
  url.searchParams.set("auth", "role");
  url.searchParams.set("next", next);
  return url.pathname + url.search + url.hash;
}
