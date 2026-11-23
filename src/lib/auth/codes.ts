import type { CodePurpose, Prisma } from "@prisma/client";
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

export async function sendEmailCode(
  rawEmail: string,
  purpose: CodePurpose,
  mailer: EmailSender,
  opts: { ip?: string; subjectOverride?: string; textOverride?: string; payload?: Prisma.InputJsonValue } = {},
  now: Date = new Date(),
): Promise<{ ok: true } | { ok: false; reason: "rate_limited" | "invalid_email" }> {
  const email = normalizeEmail(rawEmail);
  if (!email) return { ok: false, reason: "invalid_email" };

  try {
    if (!(await hit(`code:${email}`, EMAIL_LIMIT, WINDOW_MS, now)).ok) return { ok: false, reason: "rate_limited" };
    if (opts.ip && !(await hit(`code-ip:${opts.ip}`, IP_LIMIT, WINDOW_MS, now)).ok) {
      return { ok: false, reason: "rate_limited" };
    }
  } catch {
    return { ok: false, reason: "rate_limited" }; // fail closed
  }

  const code = await issueCode({ email, purpose }, EMAIL_CODE_TTL_MINUTES, now, opts.payload);
  await mailer.send({
    to: email,
    subject: opts.subjectOverride ?? "Your Needam code",
    text: opts.textOverride ?? `Your Needam code is ${code}. It expires in ${EMAIL_CODE_TTL_MINUTES} minutes.`,
  });
  return { ok: true };
}

/** On success returns the `payload` stored by sendEmailCode (omitted when none). */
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
