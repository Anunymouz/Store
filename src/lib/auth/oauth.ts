import { Apple, Google } from "arctic";
import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from "jose";
import { Prisma, type Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { AccountCtx } from "@/lib/auth/account";
import { normalizeEmail } from "@/lib/auth/codes";
import { createSession } from "@/lib/auth/session";

/**
 * Google and Apple sign-in: provider config, ID-token verification, claim parsing, and the
 * account rules (`signInWithProvider`). The `/auth/[provider]/*` route handlers stay thin.
 */

export type ProviderSlug = "google" | "apple";
export type ProviderName = "GOOGLE" | "APPLE";

export const OAUTH_STATE_COOKIE = "nd_oauth_state";
/** Google: the PKCE code verifier. Apple: the OIDC nonce (Apple's web flow has no PKCE). */
export const OAUTH_VERIFIER_COOKIE = "nd_oauth_verifier";
export const OAUTH_NEXT_COOKIE = "nd_oauth_next";
export const OAUTH_COOKIES = [OAUTH_STATE_COOKIE, OAUTH_VERIFIER_COOKIE, OAUTH_NEXT_COOKIE] as const;
export const OAUTH_FAILED_PATH = "/?auth=signin&error=oauth_failed";

const FLOW_MAX_AGE_SECONDS = 10 * 60;
const NAME_MAX = 60;

const env = (k: string): string | undefined => process.env[k]?.trim() || undefined;

/** In production APP_URL is also required, so redirect URIs never come from the Host header. */
export function providerEnabled(p: ProviderSlug): boolean {
  if (process.env.NODE_ENV === "production" && !env("APP_URL")) return false;
  if (p === "google") return Boolean(env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET"));
  return Boolean(env("APPLE_CLIENT_ID") && env("APPLE_TEAM_ID") && env("APPLE_KEY_ID") && env("APPLE_PRIVATE_KEY"));
}

/** The provider from a route segment, or null when unknown or not configured (routes then 404). */
export function enabledProvider(segment: string): ProviderSlug | null {
  if (segment !== "google" && segment !== "apple") return null;
  return providerEnabled(segment) ? segment : null;
}

export const providerName = (p: ProviderSlug): ProviderName => (p === "google" ? "GOOGLE" : "APPLE");

/** Public base URL: APP_URL when set (proxies may hide the real host), else the request's origin. */
export function appBaseUrl(requestOrigin: string): string {
  return (env("APP_URL") ?? requestOrigin).replace(/\/$/, "");
}

export const callbackUrl = (base: string, p: ProviderSlug) => `${base}/auth/${p}/callback`;

/**
 * Cookies that carry state/verifier/next between start and callback. Google returns with a top-level
 * GET, so `lax` is enough. Apple returns with a cross-site form POST (`response_mode=form_post`), which
 * only carries `SameSite=None` cookies, and browsers require `Secure` with `None`. Browsers accept
 * `Secure` cookies from http://localhost, and Apple refuses non-https redirect URIs anyway, so testing
 * Apple locally needs an https tunnel; the Apple cookies are therefore `None` + `Secure` everywhere.
 */
export function flowCookieOptions(p: ProviderSlug) {
  const base = { httpOnly: true, path: "/auth", maxAge: FLOW_MAX_AGE_SECONDS } as const;
  return p === "apple"
    ? { ...base, sameSite: "none" as const, secure: true }
    : { ...base, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" };
}

export function googleClient(redirectURI: string): Google {
  return new Google(env("GOOGLE_CLIENT_ID")!, env("GOOGLE_CLIENT_SECRET")!, redirectURI);
}

/** APPLE_PRIVATE_KEY is the .p8 PKCS8 PEM; `\n` escapes (one-line env values) are accepted. */
export function applePrivateKey(raw: string): Uint8Array {
  const body = raw
    .replace(/\\n/g, "\n")
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  return new Uint8Array(Buffer.from(body, "base64"));
}

export function appleClient(redirectURI: string): Apple {
  return new Apple(
    env("APPLE_CLIENT_ID")!,
    env("APPLE_TEAM_ID")!,
    env("APPLE_KEY_ID")!,
    applePrivateKey(env("APPLE_PRIVATE_KEY")!),
    redirectURI,
  );
}

export const clientId = (p: ProviderSlug): string => env(p === "google" ? "GOOGLE_CLIENT_ID" : "APPLE_CLIENT_ID")!;

// ---------- ID token verification ----------

const ISSUERS: Record<ProviderName, string[]> = {
  GOOGLE: ["https://accounts.google.com", "accounts.google.com"],
  APPLE: ["https://appleid.apple.com"],
};
const JWKS_URLS: Record<ProviderName, string> = {
  GOOGLE: "https://www.googleapis.com/oauth2/v3/certs",
  APPLE: "https://appleid.apple.com/auth/keys",
};
const remoteKeys = new Map<ProviderName, JWTVerifyGetKey>();
function providerKeys(p: ProviderName): JWTVerifyGetKey {
  let keys = remoteKeys.get(p);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(JWKS_URLS[p]));
    remoteKeys.set(p, keys);
  }
  return keys;
}

/**
 * Verifies signature (provider JWKS), `iss`, `aud`, `exp`, and the nonce (required for Apple). Throws on
 * any failure. `keys` is injectable for tests; production uses the provider's remote JWKS.
 */
export async function verifyIdToken(
  provider: ProviderName,
  idToken: string,
  opts: { clientId: string; nonce?: string },
  keys: JWTVerifyGetKey = providerKeys(provider),
): Promise<JWTPayload> {
  if (provider === "APPLE" && !opts.nonce) throw new errors.JOSEError("nonce required");
  const { payload } = await jwtVerify(idToken, keys, {
    issuer: ISSUERS[provider],
    audience: opts.clientId,
    algorithms: ["RS256"],
    requiredClaims: ["sub", "exp", "iat"],
    clockTolerance: 30,
  });
  if (opts.nonce !== undefined && payload.nonce !== opts.nonce) {
    throw new errors.JWTClaimValidationFailed('unexpected "nonce" claim value', payload, "nonce", "check_failed");
  }
  return payload;
}

// ---------- claims ----------

export type ProviderProfile = {
  provider: ProviderName;
  providerUserId: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
};

const cleanName = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, NAME_MAX) : null;

/**
 * Builds the profile from VERIFIED claims. Google's name comes from the `name` claim; Apple puts no
 * name in the token, so `appleName` (from the first sign-in's form) is used instead.
 * Google's `email_verified` is only authoritative for @gmail.com addresses and Workspace accounts
 * (`hd` present); any other Google email is treated as unverified (no link, not stored).
 */
export function profileFromClaims(
  provider: ProviderName,
  claims: Record<string, unknown>,
  appleName: string | null,
): ProviderProfile {
  const sub = claims.sub;
  if (typeof sub !== "string" || !sub) throw new Error("missing sub");
  const v = claims.email_verified;
  const email = typeof claims.email === "string" && claims.email ? claims.email : null;
  let emailVerified = v === true || v === "true";
  if (provider === "GOOGLE" && emailVerified) {
    const gmail = !!email && email.trim().toLowerCase().endsWith("@gmail.com");
    const workspace = typeof claims.hd === "string" && claims.hd.trim() !== "";
    emailVerified = gmail || workspace;
  }
  return {
    provider,
    providerUserId: sub,
    email,
    emailVerified,
    name: provider === "APPLE" ? cleanName(appleName) : cleanName(claims.name),
  };
}

/** Apple sends `user` (JSON) in the form POST on the first sign-in only. Only the name is used. */
export function appleNameFromForm(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    const name = (parsed as { name?: { firstName?: unknown; lastName?: unknown } } | null)?.name;
    if (!name || typeof name !== "object") return null;
    const parts = [name.firstName, name.lastName].filter((s): s is string => typeof s === "string" && !!s.trim());
    return cleanName(parts.map((s) => s.trim()).join(" "));
  } catch {
    return null;
  }
}

// ---------- account rules ----------

export type ProviderSignInResult = { status: "signed_in"; userId: string; sessionToken: string; needsRole: boolean };

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/**
 * Existing OAuthAccount → that user. Else a VERIFIED email matching a user links to it (unless that user
 * already has a different account at this provider, or is an unverified password account: a sign-up
 * someone may have pre-registered with this email). Else a new user with no role (email only if
 * verified and free). Unverified emails never link. A stored name is never replaced or cleared.
 */
export async function signInWithProvider(
  profile: ProviderProfile,
  _ctx: AccountCtx,
  now: Date = new Date(),
): Promise<ProviderSignInResult> {
  const email = profile.email ? normalizeEmail(profile.email) : null;
  const verifiedEmail = profile.emailVerified ? email : null;
  const name = cleanName(profile.name);
  const key = { provider: profile.provider, providerUserId: profile.providerUserId };

  let user: { id: string; primaryRole: Role | null } | null = null;
  // A concurrent sign-in can win a unique constraint (same subject, same email, or a second link of the
  // same user at this provider via @@unique([userId, provider])); the retry then sees what it created.
  for (let attempt = 0; !user; attempt++) {
    try {
      user = await prisma.$transaction(async (tx) => {
        const linked = await tx.oAuthAccount.findUnique({
          where: { provider_providerUserId: key },
          select: { user: { select: { id: true, primaryRole: true, name: true } } },
        });
        if (linked) {
          if (name && !linked.user.name) await tx.user.update({ where: { id: linked.user.id }, data: { name } });
          return linked.user;
        }

        const match = verifiedEmail
          ? await tx.user.findUnique({
              where: { email: verifiedEmail },
              select: { id: true, primaryRole: true, name: true, emailVerifiedAt: true, passwordHash: true },
            })
          : null;
        const preHijack = !!match && !match.emailVerifiedAt && !!match.passwordHash;
        const samePro = match
          ? await tx.oAuthAccount.findFirst({ where: { userId: match.id, provider: profile.provider }, select: { id: true } })
          : null;
        if (match && !samePro && !preHijack) {
          await tx.oAuthAccount.create({ data: { ...key, userId: match.id, email } });
          const data = { ...(name && !match.name ? { name } : {}), ...(match.emailVerifiedAt ? {} : { emailVerifiedAt: now }) };
          if (Object.keys(data).length) await tx.user.update({ where: { id: match.id }, data });
          return { id: match.id, primaryRole: match.primaryRole };
        }

        const ownEmail = match ? null : verifiedEmail; // the address belongs to someone else
        return tx.user.create({
          data: {
            email: ownEmail,
            emailVerifiedAt: ownEmail ? now : null,
            name,
            roles: [],
            oauthAccounts: { create: { ...key, email } },
          },
          select: { id: true, primaryRole: true },
        });
      });
    } catch (e) {
      if (!isUniqueViolation(e) || attempt >= 2) throw e;
    }
  }

  const sessionToken = await createSession(user.id, now);
  return { status: "signed_in", userId: user.id, sessionToken, needsRole: !user.primaryRole };
}
