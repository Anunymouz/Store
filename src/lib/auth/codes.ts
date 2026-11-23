import { Prisma, type CodePurpose } from "@prisma/client";
import { prisma } from "@/lib/db";
import { z } from "zod";
import { hit } from "@/lib/auth/rate-limit";
import { issueCode, verifyCode } from "@/lib/auth/code-core";
import type { EmailSender } from "@/lib/email";

export const EMAIL_CODE_TTL_MINUTES = 10;
const WINDOW_MS = 15 * 60_000;
const EMAIL_LIMIT = 3;
const IP_LIMIT = 10;

const emailSchema = z.string().email();

/** Trim, lowercase, basic shape check. Returns null when not a plausible email. */
export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return emailSchema.safeParse(email).success ? email : null;
}

/**
 * Records one email send against the `code:<email>` (and `code-ip:<ip>`) limits. Returns false when
 * over a limit or when the limiter fails (fail closed). `email` must already be normalized.
 * Exported so other mails to an address (e.g. "already have an account") share the same budget.
 */
export async function allowCodeSend(email: string, ip: string | undefined, now: Date = new Date()): Promise<boolean> {
  try {
    if (!(await hit(`code:${email}`, EMAIL_LIMIT, WINDOW_MS, now)).ok) return false;
    if (ip && !(await hit(`code-ip:${ip}`, IP_LIMIT, WINDOW_MS, now)).ok) return false;
    return true;
  } catch {
    return false; // fail closed
  }
}

/**
 * Issues a code and mails it, WITHOUT charging any limit: callers must have passed `allowCodeSend`.
 * `email` must already be normalized. Outstanding codes for the same email + purpose are consumed and
 * their payloads cleared first, so abandoned pending data (e.g. a sign-up's password hash) never lingers.
 */
export async function issueAndMailCode(
  email: string,
  purpose: CodePurpose,
  mailer: EmailSender,
  opts: { subjectOverride?: string; textOverride?: string; payload?: Prisma.InputJsonValue } = {},
  now: Date = new Date(),
): Promise<void> {
  await prisma.otpCode.updateMany({
    where: { email, purpose, consumedAt: null },
    data: { consumedAt: now, payload: Prisma.DbNull },
  });
  const code = await issueCode({ email, purpose }, EMAIL_CODE_TTL_MINUTES, now, opts.payload);
  await mailer.send({
    to: email,
    subject: opts.subjectOverride ?? "Your Needam code",
    text: opts.textOverride ?? `Your Needam code is ${code}. It expires in ${EMAIL_CODE_TTL_MINUTES} minutes.`,
  });
}

export async function sendEmailCode(
  rawEmail: string,
  purpose: CodePurpose,
  mailer: EmailSender,
  opts: { ip?: string; subjectOverride?: string; textOverride?: string; payload?: Prisma.InputJsonValue } = {},
  now: Date = new Date(),
): Promise<{ ok: true } | { ok: false; reason: "rate_limited" | "invalid_email" }> {
  const email = normalizeEmail(rawEmail);
  if (!email) return { ok: false, reason: "invalid_email" };
  if (!(await allowCodeSend(email, opts.ip, now))) return { ok: false, reason: "rate_limited" };
  const { subjectOverride, textOverride, payload } = opts;
  await issueAndMailCode(email, purpose, mailer, { subjectOverride, textOverride, payload }, now);
  return { ok: true };
}

/**
 * On success returns the `payload` stored by sendEmailCode (omitted when none). The stored payload is
 * cleared from the row when the code is consumed, expires or runs out of attempts, so it is returned
 * at most once.
 */
export async function verifyEmailCode(
  rawEmail: string,
  purpose: CodePurpose,
  code: string,
  now: Date = new Date(),
): Promise<{ ok: true; payload?: Prisma.JsonValue } | { ok: false; reason: "invalid" | "expired" | "too_many_attempts" }> {
  const email = normalizeEmail(rawEmail);
  if (!email) return { ok: false, reason: "invalid" };
  const r = await verifyCode({ email, purpose }, code, now);
  if (!r.ok) return r;
  return r.payload === null ? { ok: true } : { ok: true, payload: r.payload };
}
