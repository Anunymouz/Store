import { beforeEach, describe, expect, it } from "vitest";
import { requestOtp, verifyOtp } from "@/lib/auth/otp";
import { ConsoleSmsSender } from "@/lib/sms/console";
import { prisma } from "@/lib/db";
import { resetDb } from "../../helpers/db";

const PHONE = "0244123456";
const T0 = new Date("2026-01-01T10:00:00Z");
const min = (n: number) => new Date(T0.getTime() + n * 60_000);

function codeFrom(sms: ConsoleSmsSender, i = sms.sent.length - 1): string {
  const m = sms.sent[i].body.match(/Your code is (\d{6})\. It expires in 5 minutes\./);
  if (!m) throw new Error("unexpected sms body: " + sms.sent[i].body);
  return m[1];
}

describe("otp", () => {
  let sms: ConsoleSmsSender;
  beforeEach(async () => {
    await resetDb();
    sms = new ConsoleSmsSender();
  });

  it("sends a code to the normalized phone and stores only a hash", async () => {
    expect(await requestOtp(PHONE, sms, T0)).toEqual({ ok: true });
    expect(sms.sent[0].to).toBe("+233244123456");
    const row = await prisma.otpCode.findFirstOrThrow();
    expect(row.codeHash).not.toContain(codeFrom(sms));
  });

  it("rejects an invalid phone", async () => {
    expect(await requestOtp("abc", sms, T0)).toEqual({ ok: false, reason: "invalid_phone" });
    expect(sms.sent).toHaveLength(0);
  });

  it("verifies the right code, creating the user once", async () => {
    await requestOtp(PHONE, sms, T0);
    const first = await verifyOtp(PHONE, codeFrom(sms), min(1));
    expect(first).toMatchObject({ ok: true, isNew: true });
    await requestOtp(PHONE, sms, min(2));
    const second = await verifyOtp(PHONE, codeFrom(sms), min(3));
    expect(second).toMatchObject({ ok: true, isNew: false });
    if (first.ok && second.ok) expect(second.userId).toBe(first.userId);
  });

  it("locks after 5 wrong attempts, even with the right code", async () => {
    await requestOtp(PHONE, sms, T0);
    const right = codeFrom(sms);
    const wrong = right === "111111" ? "222222" : "111111";
    for (let i = 0; i < 5; i++) {
      expect(await verifyOtp(PHONE, wrong, min(1))).toEqual({ ok: false, reason: "invalid" });
    }
    expect(await verifyOtp(PHONE, right, min(1))).toEqual({ ok: false, reason: "too_many_attempts" });
  });

  it("expires after 5 minutes", async () => {
    await requestOtp(PHONE, sms, T0);
    expect(await verifyOtp(PHONE, codeFrom(sms), min(6))).toEqual({ ok: false, reason: "expired" });
  });

  it("rate limits the 4th request within 15 minutes", async () => {
    for (let i = 0; i < 3; i++) expect(await requestOtp(PHONE, sms, min(i))).toEqual({ ok: true });
    expect(await requestOtp(PHONE, sms, min(4))).toEqual({ ok: false, reason: "rate_limited" });
    expect(sms.sent).toHaveLength(3);
    expect(await requestOtp(PHONE, sms, min(16))).toEqual({ ok: true });
  });

  it("does not allow a code to be used twice", async () => {
    await requestOtp(PHONE, sms, T0);
    const code = codeFrom(sms);
    expect((await verifyOtp(PHONE, code, min(1))).ok).toBe(true);
    expect(await verifyOtp(PHONE, code, min(2))).toEqual({ ok: false, reason: "invalid" });
  });

  it("uses fixed code 000000 in test mode, but never in production", async () => {
    const prev = { m: process.env.OTP_TEST_MODE, n: process.env.NODE_ENV };
    try {
      process.env.OTP_TEST_MODE = "1";
      (process.env as Record<string, string>).NODE_ENV = "test";
      await requestOtp(PHONE, sms, T0);
      expect(codeFrom(sms)).toBe("000000");
      (process.env as Record<string, string>).NODE_ENV = "production";
      await requestOtp(PHONE, sms, min(1));
      expect(codeFrom(sms)).toMatch(/^\d{6}$/);
      // 1-in-a-million collision with 000000 is acceptable; assert via the stored hash instead
      const rows = await prisma.otpCode.findMany({ orderBy: { createdAt: "asc" } });
      expect(rows[1].codeHash).not.toBe(rows[0].codeHash);
    } finally {
      if (prev.m === undefined) delete process.env.OTP_TEST_MODE;
      else process.env.OTP_TEST_MODE = prev.m;
      (process.env as Record<string, string | undefined>).NODE_ENV = prev.n;
    }
  });

  it("invalidates earlier outstanding codes once a later one is verified", async () => {
    const prev = process.env.OTP_TEST_MODE;
    delete process.env.OTP_TEST_MODE;
    try {
      await requestOtp(PHONE, sms, T0);
      await requestOtp(PHONE, sms, min(2));
      const [a, b] = [codeFrom(sms, 0), codeFrom(sms, 1)];
      expect((await verifyOtp(PHONE, b, min(3))).ok).toBe(true);
      expect((await verifyOtp(PHONE, a, min(4))).ok).toBe(false);
    } finally {
      if (prev !== undefined) process.env.OTP_TEST_MODE = prev;
    }
  });

  it("caps attempts under concurrent wrong guesses", async () => {
    await requestOtp(PHONE, sms, T0);
    const right = codeFrom(sms);
    const wrong = right === "111111" ? "222222" : "111111";
    const results = await Promise.all(Array.from({ length: 10 }, () => verifyOtp(PHONE, wrong, min(1))));
    expect(results.filter((r) => !r.ok && r.reason === "invalid")).toHaveLength(5);
    expect(results.filter((r) => !r.ok && r.reason === "too_many_attempts")).toHaveLength(5);
    expect((await prisma.otpCode.findFirstOrThrow()).attempts).toBe(5);
    expect(await verifyOtp(PHONE, right, min(1))).toEqual({ ok: false, reason: "too_many_attempts" });
  });
});
