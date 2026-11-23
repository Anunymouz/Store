import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { allowCodeSend, issueAndMailCode, normalizeEmail, sendEmailCode, verifyEmailCode } from "@/lib/auth/codes";
import { isTrustedDevice, trustDevice } from "@/lib/auth/devices";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { hit } from "@/lib/auth/rate-limit";
import { createSession } from "@/lib/auth/session";
import { normalizeGhanaPhone } from "@/lib/phone";
import { getEmailSender, type EmailSender } from "@/lib/email";

/** Email + password accounts: sign-up, sign-in (with email code on new devices), reset, sign-out-everywhere. */

export type AccountCtx = { ip?: string; deviceToken?: string; mailer?: EmailSender };

export const MAX_PASSWORD_LENGTH = 1024;
const WINDOW_MS = 15 * 60_000;
const PW_EMAIL_LIMIT = 5;
const PW_IP_LIMIT = 20;

const ALREADY_SUBJECT = "Sign in to Needam";
const ALREADY_TEXT =
  "Someone tried to create a Needam account with this email. You already have one — sign in instead. If this wasn't you, ignore this email.";

// Hashed once per process (warmed at load) so an unknown-email sign-in costs the same as a real
// password check. A failure is never left as an unhandled rejection and is retried on next use.
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword(randomBytes(32).toString("base64url")).catch((e: unknown) => {
    dummyHash = undefined;
    throw e;
  });
  return dummyHash;
}
void getDummyHash().catch(() => {});

const newToken = () => randomBytes(32).toString("base64url");
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
function sameHash(aHex: string, bHex: string): boolean {
  const a = Buffer.from(aHex, "hex");
  const b = Buffer.from(bHex, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const nameSchema = z.string().trim().min(2).max(60);
const pendingSignUpSchema = z.object({
  passwordHash: z.string().min(1),
  role: z.nativeEnum(Role),
  pendingTokenHash: z.string().regex(/^[0-9a-f]{64}$/),
});

type PasswordCode = "too_short" | "too_common" | "too_long";
const passwordIssue = (plain: string): PasswordCode | null =>
  plain.length > MAX_PASSWORD_LENGTH ? "too_long" : passwordProblem(plain);

const mailerOf = (ctx: AccountCtx) => ctx.mailer ?? getEmailSender();

/** Sends without letting a mail failure change the reply (which would reveal whether an account exists). */
async function sendQuietly(what: string, send: () => Promise<void>): Promise<void> {
  try {
    await send();
  } catch (e) {
    console.error(`[account] ${what} email failed`, e);
  }
}

/**
 * `pendingToken` must be handed back to `completeEmailSignUp`; only its SHA-256 is stored, so a later
 * start for the same email by someone else cannot complete (or alter) this sign-up.
 */
export type StartSignUpResult =
  | { status: "code_sent"; pendingToken: string }
  | {
      status: "error";
      field: "email" | "password" | "role";
      code: "invalid_email" | "invalid_role" | PasswordCode | "rate_limited";
    };

export async function startEmailSignUp(
  input: { email: string; password: string; role: Role },
  ctx: AccountCtx,
  now: Date = new Date(),
): Promise<StartSignUpResult> {
  const email = normalizeEmail(input.email);
  if (!email) return { status: "error", field: "email", code: "invalid_email" };
  const role = z.nativeEnum(Role).safeParse(input.role);
  if (!role.success) return { status: "error", field: "role", code: "invalid_role" };
  // Validate the password before looking the email up, so the reply never depends on whether it exists.
  const problem = passwordIssue(input.password);
  if (problem) return { status: "error", field: "password", code: problem };

  // Hash on both paths so response time does not reveal whether the email has an account.
  const passwordHash = await hashPassword(input.password);
  // Returned on both branches; on the existing-account branch it is stored nowhere.
  const pendingToken = newToken();
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  const mailer = mailerOf(ctx);

  if (existing) {
    if (!(await allowCodeSend(email, ctx.ip, now))) return { status: "error", field: "email", code: "rate_limited" };
    await mailer.send({ to: email, subject: ALREADY_SUBJECT, text: ALREADY_TEXT });
    return { status: "code_sent", pendingToken };
  }

  const payload = { passwordHash, role: role.data, pendingTokenHash: sha256(pendingToken) };
  const sent = await sendEmailCode(email, "signup", mailer, { ip: ctx.ip, payload }, now);
  if (!sent.ok) {
    return sent.reason === "invalid_email"
      ? { status: "error", field: "email", code: "invalid_email" }
      : { status: "error", field: "email", code: "rate_limited" };
  }
  return { status: "code_sent", pendingToken };
}

export type CompleteSignUpResult =
  | { status: "signed_in"; userId: string; sessionToken: string; deviceToken: string }
  | { status: "error"; code: "invalid_code" | "invalid_name" };

export async function completeEmailSignUp(
  input: { email: string; code: string; name: string; pendingToken: string },
  _ctx: AccountCtx,
  now: Date = new Date(),
): Promise<CompleteSignUpResult> {
  // Check the name first so a typo does not burn the code.
  const name = nameSchema.safeParse(input.name);
  if (!name.success) return { status: "error", code: "invalid_name" };
  const email = normalizeEmail(input.email);
  if (!email) return { status: "error", code: "invalid_code" };

  const verified = await verifyEmailCode(email, "signup", input.code, now);
  if (!verified.ok) return { status: "error", code: "invalid_code" };
  const pending = pendingSignUpSchema.safeParse(verified.payload);
  if (!pending.success) return { status: "error", code: "invalid_code" };
  // The code row belongs to whoever started it: the browser must hold that start's token.
  if (typeof input.pendingToken !== "string" || !sameHash(pending.data.pendingTokenHash, sha256(input.pendingToken))) {
    return { status: "error", code: "invalid_code" };
  }
  const { passwordHash, role } = pending.data;

  let userId: string;
  try {
    userId = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          name: name.data,
          emailVerifiedAt: now,
          primaryRole: role,
          roles: Array.from(new Set<Role>(["BUYER", role])),
        },
        select: { id: true },
      });
      return user.id;
    });
  } catch (e) {
    // Someone (e.g. a Google sign-up) took the email after the code was sent.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { status: "error", code: "invalid_code" };
    }
    throw e;
  }

  const sessionToken = await createSession(userId, now);
  const deviceToken = await trustDevice(userId, now);
  return { status: "signed_in", userId, sessionToken, deviceToken };
}

export type SignInResult =
  | { status: "signed_in"; userId: string; sessionToken: string }
  | { status: "code_required" }
  | { status: "error"; code: "wrong_credentials" | "rate_limited" | "too_long" };

async function allowPasswordAttempt(email: string, ip: string | undefined, now: Date): Promise<boolean> {
  try {
    if (!(await hit(`pw:${email}`, PW_EMAIL_LIMIT, WINDOW_MS, now)).ok) return false;
    if (ip && !(await hit(`pw-ip:${ip}`, PW_IP_LIMIT, WINDOW_MS, now)).ok) return false;
    return true;
  } catch {
    return false; // fail closed
  }
}

export async function emailSignIn(
  input: { email: string; password: string },
  ctx: AccountCtx,
  now: Date = new Date(),
): Promise<SignInResult> {
  if (input.password.length > MAX_PASSWORD_LENGTH) return { status: "error", code: "too_long" };
  const email = normalizeEmail(input.email);
  // Every attempt counts, malformed emails included (they share one key).
  if (!(await allowPasswordAttempt(email ?? "invalid", ctx.ip, now))) {
    return { status: "error", code: "rate_limited" };
  }

  const user = email
    ? await prisma.user.findUnique({ where: { email }, select: { id: true, passwordHash: true } })
    : null;
  if (!user || !user.passwordHash) {
    await verifyPassword(input.password, await getDummyHash()); // same cost as a real check
    return { status: "error", code: "wrong_credentials" };
  }
  if (!(await verifyPassword(input.password, user.passwordHash))) {
    return { status: "error", code: "wrong_credentials" };
  }

  if (!(await isTrustedDevice(user.id, ctx.deviceToken, now))) {
    // Only the per-email code limit applies here; `pw-ip` already capped this IP. Skipping `code-ip`
    // stops an attacker from exhausting it so a correct guess is confirmed without mailing the owner.
    // A refused send must never surface as rate_limited here: after a correct password that would
    // confirm the password to an attacker. Skip the send quietly; the owner can use "resend".
    if (await allowCodeSend(email!, undefined, now)) {
      // mailerOf is inside the guard too: a missing sender must look like any other mail failure.
      await sendQuietly("login code", () => issueAndMailCode(email!, "login", mailerOf(ctx), {}, now));
    }
    return { status: "code_required" };
  }
  const sessionToken = await createSession(user.id, now);
  return { status: "signed_in", userId: user.id, sessionToken };
}

export type CodeSignInResult =
  | { status: "signed_in"; userId: string; sessionToken: string; deviceToken: string }
  | { status: "error"; code: "invalid_code" };

export async function completeSignInCode(
  input: { email: string; code: string },
  _ctx: AccountCtx,
  now: Date = new Date(),
): Promise<CodeSignInResult> {
  const email = normalizeEmail(input.email);
  if (!email) return { status: "error", code: "invalid_code" };
  const verified = await verifyEmailCode(email, "login", input.code, now);
  if (!verified.ok) return { status: "error", code: "invalid_code" };
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return { status: "error", code: "invalid_code" };

  const sessionToken = await createSession(user.id, now);
  const deviceToken = await trustDevice(user.id, now);
  return { status: "signed_in", userId: user.id, sessionToken, deviceToken };
}

/**
 * Always reports `code_sent`; a `reset` code is only mailed when an account has this email. The send
 * budget (`code:<email>`, `code-ip:<ip>`) is charged for every well-formed email, existing or not, so it
 * cannot be used to probe for accounts. Mail failures are logged, never surfaced.
 */
export async function startPasswordReset(
  input: { email: string },
  ctx: AccountCtx,
  now: Date = new Date(),
): Promise<{ status: "code_sent" }> {
  const email = normalizeEmail(input.email);
  if (email) {
    const allowed = await allowCodeSend(email, ctx.ip, now);
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (user && allowed) {
      // mailerOf is inside the guard too: a missing sender must look like any other mail failure.
      await sendQuietly("reset code", () => issueAndMailCode(email, "reset", mailerOf(ctx), {}, now));
    }
  }
  return { status: "code_sent" };
}

export type ResetResult =
  | { status: "signed_in"; userId: string; sessionToken: string; deviceToken: string }
  | { status: "error"; code: "invalid_code" | PasswordCode };

/** Sets a new password, ends every existing session, then signs in on this device. */
export async function completePasswordReset(
  input: { email: string; code: string; newPassword: string },
  _ctx: AccountCtx,
  now: Date = new Date(),
): Promise<ResetResult> {
  // Check the password first so a weak choice does not burn the code.
  const problem = passwordIssue(input.newPassword);
  if (problem) return { status: "error", code: problem };
  const email = normalizeEmail(input.email);
  if (!email) return { status: "error", code: "invalid_code" };

  const verified = await verifyEmailCode(email, "reset", input.code, now);
  if (!verified.ok) return { status: "error", code: "invalid_code" };
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return { status: "error", code: "invalid_code" };

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
  ]);
  const sessionToken = await createSession(user.id, now);
  const deviceToken = await trustDevice(user.id, now);
  return { status: "signed_in", userId: user.id, sessionToken, deviceToken };
}

/** Ends every session and forgets every trusted device for this user. */
export async function signOutEverywhere(userId: string): Promise<void> {
  await prisma.$transaction([
    prisma.session.deleteMany({ where: { userId } }),
    prisma.trustedDevice.deleteMany({ where: { userId } }),
  ]);
}

/** Saves an optional phone number (Ghana mobile → +233…) on the account. */
export async function addMyPhone(userId: string, rawPhone: string): Promise<"ok" | "invalid_phone" | "phone_taken"> {
  const phone = normalizeGhanaPhone(rawPhone);
  if (!phone) return "invalid_phone";
  try {
    await prisma.user.update({ where: { id: userId }, data: { phone } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "phone_taken";
    throw e;
  }
  return "ok";
}
