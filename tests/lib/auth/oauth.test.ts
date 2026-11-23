import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import { appleNameFromForm, profileFromClaims, providerEnabled, signInWithProvider, verifyIdToken } from "@/lib/auth/oauth";
import { getUserBySessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { resetDb } from "../../helpers/db";

const T0 = new Date("2026-01-01T10:00:00Z");

type Profile = Parameters<typeof signInWithProvider>[0];
const google = (over: Partial<Profile> = {}): Profile => ({
  provider: "GOOGLE",
  providerUserId: "g-sub-1",
  email: "ama@example.com",
  emailVerified: true,
  name: "Ama Mensah",
  ...over,
});

describe("signInWithProvider", () => {
  beforeEach(resetDb);

  it("creates a new user without a role, with a working session", async () => {
    const r = await signInWithProvider(google(), {}, T0);
    expect(r.status).toBe("signed_in");
    expect(r.needsRole).toBe(true);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: r.userId } });
    expect(user.email).toBe("ama@example.com");
    expect(user.emailVerifiedAt).toEqual(T0);
    expect(user.name).toBe("Ama Mensah");
    expect(user.primaryRole).toBeNull();
    expect(user.roles).toEqual([]);
    expect(user.passwordHash).toBeNull();
    const acct = await prisma.oAuthAccount.findMany({ where: { userId: r.userId } });
    expect(acct).toHaveLength(1);
    expect(acct[0]).toMatchObject({ provider: "GOOGLE", providerUserId: "g-sub-1", email: "ama@example.com" });
    expect((await getUserBySessionToken(r.sessionToken, T0))?.id).toBe(r.userId);
  });

  it("normalizes the provider email", async () => {
    const r = await signInWithProvider(google({ email: "  AMA@Example.COM " }), {}, T0);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: r.userId } })).email).toBe("ama@example.com");
  });

  it("signs the same provider subject into the same user, and keeps needsRole until a role is chosen", async () => {
    const a = await signInWithProvider(google(), {}, T0);
    const b = await signInWithProvider(google({ email: "changed@example.com" }), {}, T0);
    expect(b.userId).toBe(a.userId);
    expect(b.needsRole).toBe(true);
    expect(b.sessionToken).not.toBe(a.sessionToken);
    expect(await prisma.user.count()).toBe(1);

    await prisma.user.update({ where: { id: a.userId }, data: { primaryRole: "BUYER", roles: ["BUYER"] } });
    const c = await signInWithProvider(google(), {}, T0);
    expect(c.userId).toBe(a.userId);
    expect(c.needsRole).toBe(false);
  });

  it("links a verified email to an existing email account", async () => {
    const existing = await prisma.user.create({
      data: { email: "ama@example.com", passwordHash: "x", name: "Ama", emailVerifiedAt: T0, primaryRole: "SELLER", roles: ["BUYER", "SELLER"] },
    });
    const r = await signInWithProvider(google({ email: "Ama@Example.com", name: "Other Name" }), {}, T0);
    expect(r.userId).toBe(existing.id);
    expect(r.needsRole).toBe(false);
    expect(await prisma.user.count()).toBe(1);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: existing.id } });
    expect(user.name).toBe("Ama"); // a stored name is never replaced
    expect(await prisma.oAuthAccount.count({ where: { userId: existing.id, provider: "GOOGLE" } })).toBe(1);
  });

  it("never links on an unverified email: creates a separate user with no email", async () => {
    const existing = await prisma.user.create({
      data: { email: "ama@example.com", passwordHash: "x", emailVerifiedAt: T0, primaryRole: "BUYER", roles: ["BUYER"] },
    });
    const r = await signInWithProvider(google({ emailVerified: false }), {}, T0);
    expect(r.userId).not.toBe(existing.id);
    expect(r.needsRole).toBe(true);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: r.userId } });
    expect(user.email).toBeNull();
    expect(user.emailVerifiedAt).toBeNull();
    expect(await prisma.oAuthAccount.count({ where: { userId: existing.id } })).toBe(0);
  });

  it("does not store an unverified email even when nobody has it", async () => {
    const r = await signInWithProvider(google({ emailVerified: false }), {}, T0);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: r.userId } })).email).toBeNull();
  });

  it("does not link when the matching user already has a different account at the same provider", async () => {
    const first = await signInWithProvider(google({ providerUserId: "g-sub-1" }), {}, T0);
    const r = await signInWithProvider(google({ providerUserId: "g-sub-2" }), {}, T0);
    expect(r.userId).not.toBe(first.userId);
    expect(r.needsRole).toBe(true);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: r.userId } })).email).toBeNull();
    expect(await prisma.oAuthAccount.count({ where: { userId: first.userId } })).toBe(1);
  });

  it("links Google and Apple to the same user through the verified email", async () => {
    const g = await signInWithProvider(google(), {}, T0);
    const a = await signInWithProvider(
      { provider: "APPLE", providerUserId: "apple-1", email: "ama@example.com", emailVerified: true, name: null },
      {},
      T0,
    );
    expect(a.userId).toBe(g.userId);
    expect(await prisma.oAuthAccount.count({ where: { userId: g.userId } })).toBe(2);
  });

  it("Apple: a second sign-in with name null keeps the stored name", async () => {
    const apple = (name: string | null): Profile => ({
      provider: "APPLE",
      providerUserId: "001234.abcd.1234",
      email: "x7y8@privaterelay.appleid.com",
      emailVerified: true,
      name,
    });
    const first = await signInWithProvider(apple("Kofi Boateng"), {}, T0);
    const second = await signInWithProvider(apple(null), {}, T0);
    expect(second.userId).toBe(first.userId);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: first.userId } });
    expect(user.name).toBe("Kofi Boateng");
    expect(user.email).toBe("x7y8@privaterelay.appleid.com"); // relay emails are just emails
  });

  it("never links into an unverified password account (pre-registered email): creates a separate user", async () => {
    const squatter = await prisma.user.create({
      data: { email: "ama@example.com", passwordHash: "x", emailVerifiedAt: null, primaryRole: "BUYER", roles: ["BUYER"] },
    });
    const r = await signInWithProvider(google(), {}, T0);
    expect(r.userId).not.toBe(squatter.id);
    expect(r.needsRole).toBe(true);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: r.userId } })).email).toBeNull();
    expect(await prisma.oAuthAccount.count({ where: { userId: squatter.id } })).toBe(0);
  });

  it("concurrent links of two subjects to one email user: at most one links, the other gets its own user", async () => {
    const existing = await prisma.user.create({
      data: { email: "ama@example.com", emailVerifiedAt: T0, primaryRole: "BUYER", roles: ["BUYER"] },
    });
    const [a, b] = await Promise.all([
      signInWithProvider(google({ providerUserId: "g-a" }), {}, T0),
      signInWithProvider(google({ providerUserId: "g-b" }), {}, T0),
    ]);
    expect([a.userId, b.userId].filter((id) => id === existing.id)).toHaveLength(1);
    expect(await prisma.oAuthAccount.count({ where: { userId: existing.id, provider: "GOOGLE" } })).toBe(1);
  });

  it("concurrent first sign-ins with the same subject end on one user", async () => {
    const [a, b] = await Promise.all([signInWithProvider(google(), {}, T0), signInWithProvider(google(), {}, T0)]);
    expect(a.userId).toBe(b.userId);
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.oAuthAccount.count()).toBe(1);
  });
});

describe("Google email authority (claims → signInWithProvider)", () => {
  beforeEach(resetDb);

  async function existingUser(email: string) {
    return prisma.user.create({ data: { email, emailVerifiedAt: T0, primaryRole: "BUYER", roles: ["BUYER"] } });
  }
  const signIn = (claims: Record<string, unknown>) =>
    signInWithProvider(profileFromClaims("GOOGLE", { sub: "g-1", email_verified: true, ...claims }, null), {}, T0);

  it("non-gmail address without hd: separate user, not linked, email not stored", async () => {
    const existing = await existingUser("ama@company.com.gh");
    const r = await signIn({ email: "ama@company.com.gh" });
    expect(r.userId).not.toBe(existing.id);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: r.userId } })).email).toBeNull();
    expect(await prisma.oAuthAccount.count({ where: { userId: existing.id } })).toBe(0);
  });

  it("gmail address: links", async () => {
    const existing = await existingUser("ama@gmail.com");
    expect((await signIn({ email: "Ama@Gmail.com" })).userId).toBe(existing.id);
  });

  it("Workspace account (hd present): links", async () => {
    const existing = await existingUser("ama@company.com.gh");
    expect((await signIn({ email: "ama@company.com.gh", hd: "company.com.gh" })).userId).toBe(existing.id);
  });
});

describe("profileFromClaims", () => {
  it("reads Google claims", () => {
    expect(
      profileFromClaims("GOOGLE", { sub: "1", email: "a@gmail.com", email_verified: true, name: " Ama " }, null),
    ).toEqual({ provider: "GOOGLE", providerUserId: "1", email: "a@gmail.com", emailVerified: true, name: "Ama" });
  });

  it("Google: verified only for @gmail.com or with an hd claim", () => {
    expect(profileFromClaims("GOOGLE", { sub: "1", email: "a@b.co", email_verified: true }, null).emailVerified).toBe(false);
    expect(profileFromClaims("GOOGLE", { sub: "1", email: "a@b.co", email_verified: true, hd: "" }, null).emailVerified).toBe(false);
    expect(profileFromClaims("GOOGLE", { sub: "1", email: "a@b.co", email_verified: true, hd: "b.co" }, null).emailVerified).toBe(true);
    expect(profileFromClaims("GOOGLE", { sub: "1", email: "a@gmail.com", email_verified: false }, null).emailVerified).toBe(false);
    expect(profileFromClaims("GOOGLE", { sub: "1", email: "a@notgmail.com", email_verified: true }, null).emailVerified).toBe(false);
  });

  it("Apple: any verified email counts (relay emails included)", () => {
    expect(profileFromClaims("APPLE", { sub: "s", email: "x@privaterelay.appleid.com", email_verified: "true" }, null).emailVerified).toBe(true);
  });

  it("treats a missing or false email_verified as unverified", () => {
    expect(profileFromClaims("GOOGLE", { sub: "1", email: "a@b.co" }, null).emailVerified).toBe(false);
    expect(profileFromClaims("GOOGLE", { sub: "1", email: "a@b.co", email_verified: "false" }, null).emailVerified).toBe(false);
  });

  it("accepts Apple's string or boolean email_verified, and takes the name only from the form", () => {
    expect(profileFromClaims("APPLE", { sub: "s", email: "a@b.co", email_verified: "true", name: "Ignored" }, null)).toEqual({
      provider: "APPLE",
      providerUserId: "s",
      email: "a@b.co",
      emailVerified: true,
      name: null,
    });
    expect(profileFromClaims("APPLE", { sub: "s", email_verified: true }, "Kofi").name).toBe("Kofi");
    expect(profileFromClaims("APPLE", { sub: "s", email_verified: true }, null).email).toBeNull();
  });

  it("rejects claims without a subject", () => {
    expect(() => profileFromClaims("GOOGLE", { email: "a@b.co" }, null)).toThrow();
    expect(() => profileFromClaims("GOOGLE", { sub: "" }, null)).toThrow();
  });
});

describe("appleNameFromForm", () => {
  it("joins first and last name from Apple's user JSON", () => {
    expect(appleNameFromForm(JSON.stringify({ name: { firstName: "Kofi", lastName: "Boateng" }, email: "x@y.z" }))).toBe(
      "Kofi Boateng",
    );
    expect(appleNameFromForm(JSON.stringify({ name: { firstName: "Kofi" } }))).toBe("Kofi");
  });

  it("returns null when absent or malformed", () => {
    expect(appleNameFromForm(null)).toBeNull();
    expect(appleNameFromForm("not json")).toBeNull();
    expect(appleNameFromForm(JSON.stringify({ name: { firstName: " ", lastName: "" } }))).toBeNull();
    expect(appleNameFromForm(JSON.stringify({ name: { firstName: 5 } }))).toBeNull();
  });
});

describe("verifyIdToken", () => {
  async function setup() {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };
    const keys = createLocalJWKSet({ keys: [jwk] });
    const sign = (claims: Record<string, unknown>, opts: { iss?: string; aud?: string; exp?: number } = {}) =>
      new SignJWT(claims)
        .setProtectedHeader({ alg: "RS256", kid: "k1" })
        .setIssuer(opts.iss ?? "https://appleid.apple.com")
        .setAudience(opts.aud ?? "com.needam.web")
        .setSubject("apple-sub")
        .setIssuedAt()
        .setExpirationTime(opts.exp ?? "5m")
        .sign(privateKey);
    return { keys, sign };
  }
  const opts = { clientId: "com.needam.web", nonce: "n-123" };

  it("accepts a valid Apple token with the right nonce", async () => {
    const { keys, sign } = await setup();
    const claims = await verifyIdToken("APPLE", await sign({ nonce: "n-123", email: "a@b.co" }), opts, keys);
    expect(claims.sub).toBe("apple-sub");
    expect(claims.email).toBe("a@b.co");
  });

  it("rejects a wrong nonce, a missing nonce, a wrong audience, a wrong issuer and an expired token", async () => {
    const { keys, sign } = await setup();
    await expect(verifyIdToken("APPLE", await sign({ nonce: "other" }), opts, keys)).rejects.toThrow();
    await expect(verifyIdToken("APPLE", await sign({}), opts, keys)).rejects.toThrow();
    await expect(verifyIdToken("APPLE", await sign({ nonce: "n-123" }, { aud: "evil" }), opts, keys)).rejects.toThrow();
    await expect(
      verifyIdToken("APPLE", await sign({ nonce: "n-123" }, { iss: "https://evil.example" }), opts, keys),
    ).rejects.toThrow();
    const past = Math.floor(Date.now() / 1000) - 3600;
    await expect(verifyIdToken("APPLE", await sign({ nonce: "n-123" }, { exp: past }), opts, keys)).rejects.toThrow();
  });

  it("accepts both Google issuer spellings and rejects a forged signature", async () => {
    const { keys, sign } = await setup();
    const g = { clientId: "com.needam.web" };
    await expect(verifyIdToken("GOOGLE", await sign({}, { iss: "accounts.google.com" }), g, keys)).resolves.toBeTruthy();
    await expect(verifyIdToken("GOOGLE", await sign({}, { iss: "https://accounts.google.com" }), g, keys)).resolves.toBeTruthy();
    const other = await setup();
    await expect(verifyIdToken("GOOGLE", await other.sign({}, { iss: "accounts.google.com" }), g, keys)).rejects.toThrow();
  });
});

describe("providerEnabled", () => {
  afterEach(() => vi.unstubAllEnvs());
  const google = () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  };

  it("is false without provider env", () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    vi.stubEnv("APPLE_CLIENT_ID", "");
    expect(providerEnabled("google")).toBe(false);
    expect(providerEnabled("apple")).toBe(false);
  });

  it("in production also requires APP_URL", () => {
    google();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_URL", "");
    expect(providerEnabled("google")).toBe(false);
    vi.stubEnv("APP_URL", "https://needam.example");
    expect(providerEnabled("google")).toBe(true);
  });

  it("outside production APP_URL is optional", () => {
    google();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_URL", "");
    expect(providerEnabled("google")).toBe(true);
  });
});
