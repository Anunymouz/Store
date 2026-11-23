import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeEmail, sendEmailCode, verifyEmailCode } from "@/lib/auth/codes";
import { ConsoleEmailSender } from "@/lib/email/console";
import { prisma } from "@/lib/db";
import * as rl from "@/lib/auth/rate-limit";
import { resetDb } from "../../helpers/db";

const EMAIL = "ama@example.com";
const T0 = new Date("2026-01-01T10:00:00Z");
const at = (ms: number) => new Date(T0.getTime() + ms);
const min = (n: number) => at(n * 60_000);

function codeFrom(m: ConsoleEmailSender, i = m.sent.length - 1): string {
  const r = m.sent[i].text.match(/Your Needam code is (\d{6})\. It expires in 10 minutes\./);
  if (!r) throw new Error("unexpected email text: " + m.sent[i].text);
  return r[1];
}
const wrong = (c: string) => (c === "111111" ? "222222" : "111111");

describe("email codes", () => {
  let mail: ConsoleEmailSender;
  beforeEach(async () => {
    await resetDb();
    mail = new ConsoleEmailSender();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("normalizes emails", () => {
    expect(normalizeEmail("  Ama@Example.COM ")).toBe("ama@example.com");
    expect(normalizeEmail("nope")).toBeNull();
  });

  it("sends to the normalized address with the exact copy; stores only a hash", async () => {
    expect(await sendEmailCode("  Ama@Example.COM ", "signup", mail, {}, T0)).toEqual({ ok: true });
    expect(mail.sent[0].to).toBe(EMAIL);
    expect(mail.sent[0].subject).toBe("Your Needam code");
    const row = await prisma.otpCode.findFirstOrThrow();
    expect(row.email).toBe(EMAIL);
    expect(row.codeHash).not.toContain(codeFrom(mail));
    expect(await verifyEmailCode("ama@example.com", "signup", codeFrom(mail), min(1))).toEqual({ ok: true });
  });

  it("rejects an invalid email", async () => {
    expect(await sendEmailCode("abc", "signup", mail, {}, T0)).toEqual({ ok: false, reason: "invalid_email" });
    expect(mail.sent).toHaveLength(0);
  });

  it("applies subject and text overrides", async () => {
    await sendEmailCode(EMAIL, "login", mail, { subjectOverride: "S", textOverride: "T" }, T0);
    expect(mail.sent[0]).toMatchObject({ subject: "S", text: "T" });
  });

  it("uses 000000 in OTP_TEST_MODE but never in production", async () => {
    vi.stubEnv("OTP_TEST_MODE", "1");
    await sendEmailCode(EMAIL, "login", mail, {}, T0);
    expect(codeFrom(mail)).toBe("000000");
    vi.stubEnv("NODE_ENV", "production");
    await sendEmailCode("b@example.com", "login", mail, {}, T0);
    // random 6-digit; ensure the fixed-code branch is not taken by checking the stored hash
    const row = await prisma.otpCode.findFirstOrThrow({ where: { email: "b@example.com" } });
    const { createHash } = await import("node:crypto");
    expect(row.codeHash).not.toBe(createHash("sha256").update("000000").digest("hex"));
  });

  it("verifies once; second use fails", async () => {
    await sendEmailCode(EMAIL, "login", mail, {}, T0);
    const c = codeFrom(mail);
    expect(await verifyEmailCode(EMAIL, "login", c, min(1))).toEqual({ ok: true });
    expect(await verifyEmailCode(EMAIL, "login", c, min(2))).toEqual({ ok: false, reason: "invalid" });
  });

  it("expires at +10m01s", async () => {
    await sendEmailCode(EMAIL, "login", mail, {}, T0);
    expect(await verifyEmailCode(EMAIL, "login", codeFrom(mail), at(10 * 60_000 + 1000))).toEqual({
      ok: false,
      reason: "expired",
    });
  });

  it("locks after 5 wrong attempts even with the right code", async () => {
    await sendEmailCode(EMAIL, "login", mail, {}, T0);
    const c = codeFrom(mail);
    for (let i = 0; i < 5; i++) {
      expect(await verifyEmailCode(EMAIL, "login", wrong(c), min(1))).toEqual({ ok: false, reason: "invalid" });
    }
    expect(await verifyEmailCode(EMAIL, "login", c, min(1))).toEqual({ ok: false, reason: "too_many_attempts" });
  });

  it("10 concurrent wrong guesses cannot exceed the attempt limit", async () => {
    await sendEmailCode(EMAIL, "login", mail, {}, T0);
    const c = codeFrom(mail);
    await Promise.all(Array.from({ length: 10 }, () => verifyEmailCode(EMAIL, "login", wrong(c), min(1))));
    expect((await prisma.otpCode.findFirstOrThrow()).attempts).toBe(5);
    expect(await verifyEmailCode(EMAIL, "login", c, min(1))).toEqual({ ok: false, reason: "too_many_attempts" });
  });

  it("a newer code supersedes an older one", async () => {
    await sendEmailCode(EMAIL, "login", mail, {}, T0);
    await sendEmailCode(EMAIL, "login", mail, {}, min(1));
    const a = codeFrom(mail, 0);
    const b = codeFrom(mail, 1);
    expect(await verifyEmailCode(EMAIL, "login", b, min(2))).toEqual({ ok: true });
    if (a !== b) expect(await verifyEmailCode(EMAIL, "login", a, min(3))).toEqual({ ok: false, reason: "invalid" });
  });

  it("rate limits the 4th send in 15 minutes per email", async () => {
    for (let i = 0; i < 3; i++) expect(await sendEmailCode(EMAIL, "login", mail, {}, min(i))).toEqual({ ok: true });
    expect(await sendEmailCode(EMAIL, "login", mail, {}, min(4))).toEqual({ ok: false, reason: "rate_limited" });
    expect(mail.sent).toHaveLength(3);
  });

  it("rate limits per IP at 10 per 15 minutes", async () => {
    for (let i = 0; i < 10; i++) {
      expect(await sendEmailCode(`u${i}@example.com`, "login", mail, { ip: "1.2.3.4" }, min(1))).toEqual({ ok: true });
    }
    expect(await sendEmailCode("u99@example.com", "login", mail, { ip: "1.2.3.4" }, min(2))).toEqual({
      ok: false,
      reason: "rate_limited",
    });
  });

  it("fails closed when the limiter throws", async () => {
    vi.spyOn(rl, "hit").mockRejectedValue(new Error("db down"));
    expect(await sendEmailCode(EMAIL, "login", mail, {}, T0)).toEqual({ ok: false, reason: "rate_limited" });
    expect(mail.sent).toHaveLength(0);
  });

  it("does not verify across purposes", async () => {
    await sendEmailCode(EMAIL, "signup", mail, {}, T0);
    expect(await verifyEmailCode(EMAIL, "login", codeFrom(mail), min(1))).toEqual({ ok: false, reason: "invalid" });
  });

  it("returns the stored payload on successful verify", async () => {
    await sendEmailCode(EMAIL, "signup", mail, { payload: { name: "Ama" } }, T0);
    expect(await verifyEmailCode(EMAIL, "signup", codeFrom(mail), min(1))).toEqual({
      ok: true,
      payload: { name: "Ama" },
    });
  });
});
