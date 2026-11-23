import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  completeEmailSignUp,
  completePasswordReset,
  completeSignInCode,
  emailSignIn,
  signOutEverywhere,
  startEmailSignUp,
  startPasswordReset,
} from "@/lib/auth/account";
import { trustDevice, isTrustedDevice } from "@/lib/auth/devices";
import { createSession, getUserBySessionToken } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import * as rl from "@/lib/auth/rate-limit";
import { ConsoleEmailSender } from "@/lib/email/console";
import { prisma } from "@/lib/db";
import { resetDb } from "../../helpers/db";

const EMAIL = "ama@example.com";
const PASSWORD = "kente-cloth-42";
const T0 = new Date("2026-01-01T10:00:00Z");
const min = (n: number) => new Date(T0.getTime() + n * 60_000);

const ALREADY_SUBJECT = "Sign in to Needam";
const ALREADY_TEXT =
  "Someone tried to create a Needam account with this email. You already have one — sign in instead. If this wasn't you, ignore this email.";

async function makeUser(email = EMAIL, password: string | null = PASSWORD) {
  return prisma.user.create({
    data: {
      email,
      passwordHash: password ? await hashPassword(password) : null,
      name: "Ama",
      roles: ["BUYER"],
      primaryRole: "BUYER",
      emailVerifiedAt: T0,
    },
  });
}

describe("account service", () => {
  let mail: ConsoleEmailSender;
  beforeEach(async () => {
    await resetDb();
    vi.stubEnv("OTP_TEST_MODE", "1");
    mail = new ConsoleEmailSender();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe("sign-up", () => {
    it("full sign-up with code 000000 creates a verified user with roles, session and trusted device", async () => {
      expect(await startEmailSignUp({ email: EMAIL, password: PASSWORD, role: "SELLER" }, { mailer: mail }, T0)).toEqual({
        status: "code_sent",
      });
      expect(mail.sent).toHaveLength(1);
      expect(mail.sent[0].text).toContain("000000");
      expect(await prisma.user.count()).toBe(0);

      const r = await completeEmailSignUp({ email: EMAIL, code: "000000", name: "  Ama Mensah  " }, { mailer: mail }, min(1));
      expect(r.status).toBe("signed_in");
      if (r.status !== "signed_in") return;
      const user = await prisma.user.findUniqueOrThrow({ where: { id: r.userId } });
      expect(user.email).toBe(EMAIL);
      expect(user.name).toBe("Ama Mensah");
      expect(user.roles).toEqual(["BUYER", "SELLER"]);
      expect(user.primaryRole).toBe("SELLER");
      expect(user.emailVerifiedAt).toEqual(min(1));
      expect(await verifyPassword(PASSWORD, user.passwordHash!)).toBe(true);
      expect((await getUserBySessionToken(r.sessionToken, min(1)))?.id).toBe(user.id);
      expect(await isTrustedDevice(user.id, r.deviceToken, min(2))).toBe(true);
    });

    it("dedupes roles for a BUYER sign-up", async () => {
      await startEmailSignUp({ email: EMAIL, password: PASSWORD, role: "BUYER" }, { mailer: mail }, T0);
      const r = await completeEmailSignUp({ email: EMAIL, code: "000000", name: "Ama" }, { mailer: mail }, min(1));
      if (r.status !== "signed_in") throw new Error("expected signed_in");
      const user = await prisma.user.findUniqueOrThrow({ where: { id: r.userId } });
      expect(user.roles).toEqual(["BUYER"]);
      expect(user.primaryRole).toBe("BUYER");
    });

    it("clears the pending password hash from the code row after verify", async () => {
      await startEmailSignUp({ email: EMAIL, password: PASSWORD, role: "BUYER" }, { mailer: mail }, T0);
      const pending = await prisma.otpCode.findFirstOrThrow();
      expect(pending.payload).toMatchObject({ role: "BUYER" });
      expect(JSON.stringify(pending.payload)).not.toContain(PASSWORD);
      await completeEmailSignUp({ email: EMAIL, code: "000000", name: "Ama" }, { mailer: mail }, min(1));
      const rows = await prisma.otpCode.findMany();
      expect(rows.every((row) => row.payload === null)).toBe(true);
    });

    it("works with mixed-case emails on both steps", async () => {
      expect(
        (await startEmailSignUp({ email: "  Ama@Example.COM ", password: PASSWORD, role: "BUYER" }, { mailer: mail }, T0))
          .status,
      ).toBe("code_sent");
      expect(mail.sent[0].to).toBe(EMAIL);
      const r = await completeEmailSignUp({ email: "AMA@example.com", code: "000000", name: "Ama" }, { mailer: mail }, min(1));
      expect(r.status).toBe("signed_in");
      expect((await prisma.user.findFirstOrThrow()).email).toBe(EMAIL);
    });

    it("existing email: returns code_sent, sends the 'already have an account' mail, any code fails, user unchanged", async () => {
      const existing = await makeUser();
      const r = await startEmailSignUp({ email: "AMA@example.com", password: "another-pass-77", role: "SELLER" }, { mailer: mail }, T0);
      expect(r).toEqual({ status: "code_sent" });
      expect(mail.sent).toEqual([{ to: EMAIL, subject: ALREADY_SUBJECT, text: ALREADY_TEXT }]);
      expect(await prisma.otpCode.count()).toBe(0);

      expect(await completeEmailSignUp({ email: EMAIL, code: "000000", name: "Mallory" }, { mailer: mail }, min(1))).toEqual({
        status: "error",
        code: "invalid_code",
      });
      expect(await completeEmailSignUp({ email: EMAIL, code: "123456", name: "Mallory" }, { mailer: mail }, min(1))).toEqual({
        status: "error",
        code: "invalid_code",
      });
      const after = await prisma.user.findUniqueOrThrow({ where: { id: existing.id } });
      expect(after).toEqual(existing);
      expect(await prisma.user.count()).toBe(1);
      expect(await prisma.session.count()).toBe(0);
    });

    it("rate-limits the existing-email path with the code:<email> key", async () => {
      await makeUser();
      for (let i = 0; i < 3; i++) {
        expect((await startEmailSignUp({ email: EMAIL, password: PASSWORD, role: "BUYER" }, { mailer: mail }, min(i))).status).toBe(
          "code_sent",
        );
      }
      expect(await startEmailSignUp({ email: EMAIL, password: PASSWORD, role: "BUYER" }, { mailer: mail }, min(4))).toEqual({
        status: "error",
        field: "email",
        code: "rate_limited",
      });
      expect(mail.sent).toHaveLength(3);
    });

    it("rejects weak, too-long passwords and bad emails without sending mail", async () => {
      const ctx = { mailer: mail };
      expect(await startEmailSignUp({ email: EMAIL, password: "short", role: "BUYER" }, ctx, T0)).toEqual({
        status: "error",
        field: "password",
        code: "too_short",
      });
      expect(await startEmailSignUp({ email: EMAIL, password: "password123", role: "BUYER" }, ctx, T0)).toEqual({
        status: "error",
        field: "password",
        code: "too_common",
      });
      expect(await startEmailSignUp({ email: EMAIL, password: "a".repeat(1025), role: "BUYER" }, ctx, T0)).toEqual({
        status: "error",
        field: "password",
        code: "too_long",
      });
      expect(await startEmailSignUp({ email: "nope", password: PASSWORD, role: "BUYER" }, ctx, T0)).toEqual({
        status: "error",
        field: "email",
        code: "invalid_email",
      });
      expect(mail.sent).toHaveLength(0);
      expect(await prisma.otpCode.count()).toBe(0);
    });

    it("weak password is rejected even when the email already has an account (no existence leak)", async () => {
      await makeUser();
      expect(await startEmailSignUp({ email: EMAIL, password: "short", role: "BUYER" }, { mailer: mail }, T0)).toEqual({
        status: "error",
        field: "password",
        code: "too_short",
      });
      expect(mail.sent).toHaveLength(0);
    });

    it("rejects a bad name without consuming the code", async () => {
      await startEmailSignUp({ email: EMAIL, password: PASSWORD, role: "BUYER" }, { mailer: mail }, T0);
      expect(await completeEmailSignUp({ email: EMAIL, code: "000000", name: " A " }, { mailer: mail }, min(1))).toEqual({
        status: "error",
        code: "invalid_name",
      });
      expect(await completeEmailSignUp({ email: EMAIL, code: "000000", name: "x".repeat(61) }, { mailer: mail }, min(1))).toEqual({
        status: "error",
        code: "invalid_name",
      });
      expect((await completeEmailSignUp({ email: EMAIL, code: "000000", name: "Ama" }, { mailer: mail }, min(1))).status).toBe(
        "signed_in",
      );
    });

    it("returns invalid_code when the email gets taken between start and complete (race)", async () => {
      await startEmailSignUp({ email: EMAIL, password: PASSWORD, role: "BUYER" }, { mailer: mail }, T0);
      await makeUser(); // e.g. a Google sign-up landed in between
      expect(await completeEmailSignUp({ email: EMAIL, code: "000000", name: "Ama" }, { mailer: mail }, min(1))).toEqual({
        status: "error",
        code: "invalid_code",
      });
      expect(await prisma.user.count()).toBe(1);
    });
  });

  describe("sign-in", () => {
    it("trusted device signs in with no code", async () => {
      const user = await makeUser();
      const deviceToken = await trustDevice(user.id, T0);
      const r = await emailSignIn({ email: EMAIL, password: PASSWORD }, { mailer: mail, deviceToken }, min(1));
      expect(r.status).toBe("signed_in");
      if (r.status !== "signed_in") return;
      expect(r.userId).toBe(user.id);
      expect((await getUserBySessionToken(r.sessionToken, min(1)))?.id).toBe(user.id);
      expect(mail.sent).toHaveLength(0);
    });

    it("untrusted device: code_required (login code sent), then signed_in with a device token", async () => {
      const user = await makeUser();
      expect(await emailSignIn({ email: "Ama@EXAMPLE.com ", password: PASSWORD }, { mailer: mail }, T0)).toEqual({
        status: "code_required",
      });
      expect(await prisma.session.count()).toBe(0);
      expect(mail.sent).toHaveLength(1);
      expect(mail.sent[0].to).toBe(EMAIL);
      expect((await prisma.otpCode.findFirstOrThrow()).purpose).toBe("login");

      const r = await completeSignInCode({ email: "AMA@example.com", code: "000000" }, { mailer: mail }, min(1));
      expect(r.status).toBe("signed_in");
      if (r.status !== "signed_in") return;
      expect(r.userId).toBe(user.id);
      expect((await getUserBySessionToken(r.sessionToken, min(1)))?.id).toBe(user.id);
      expect(await isTrustedDevice(user.id, r.deviceToken, min(2))).toBe(true);

      // The new device is now trusted: next sign-in needs no code.
      const again = await emailSignIn({ email: EMAIL, password: PASSWORD }, { mailer: mail, deviceToken: r.deviceToken }, min(3));
      expect(again.status).toBe("signed_in");
    });

    it("another user's device token still requires a code", async () => {
      await makeUser();
      const other = await makeUser("kofi@example.com");
      const othersDevice = await trustDevice(other.id, T0);
      expect(await emailSignIn({ email: EMAIL, password: PASSWORD }, { mailer: mail, deviceToken: othersDevice }, min(1))).toEqual({
        status: "code_required",
      });
    });

    it("completeSignInCode rejects a wrong code and a code for an unknown email", async () => {
      await makeUser();
      await emailSignIn({ email: EMAIL, password: PASSWORD }, { mailer: mail }, T0);
      expect(await completeSignInCode({ email: EMAIL, code: "123456" }, { mailer: mail }, min(1))).toEqual({
        status: "error",
        code: "invalid_code",
      });
      expect(await completeSignInCode({ email: "nobody@example.com", code: "000000" }, { mailer: mail }, min(1))).toEqual({
        status: "error",
        code: "invalid_code",
      });
      expect(await prisma.session.count()).toBe(0);
    });

    it("wrong password, unknown email and a password-less user give the identical error", async () => {
      await makeUser();
      await makeUser("oauth@example.com", null);
      const wrong = await emailSignIn({ email: EMAIL, password: "not-the-password" }, { mailer: mail }, T0);
      const unknown = await emailSignIn({ email: "ghost@example.com", password: PASSWORD }, { mailer: mail }, T0);
      const noHash = await emailSignIn({ email: "oauth@example.com", password: PASSWORD }, { mailer: mail }, T0);
      expect(wrong).toEqual({ status: "error", code: "wrong_credentials" });
      expect(unknown).toEqual(wrong);
      expect(noHash).toEqual(wrong);
      expect(mail.sent).toHaveLength(0);
    });

    it("unknown email still runs a password verify (timing)", async () => {
      const pw = await import("@/lib/auth/password");
      const spy = vi.spyOn(pw, "verifyPassword");
      await emailSignIn({ email: "ghost@example.com", password: PASSWORD }, { mailer: mail }, T0);
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it("6th attempt for the same email is rate_limited, even with the right password", async () => {
      await makeUser();
      for (let i = 0; i < 5; i++) {
        expect(await emailSignIn({ email: EMAIL, password: "nope-nope-nope" }, { mailer: mail }, min(i))).toEqual({
          status: "error",
          code: "wrong_credentials",
        });
      }
      expect(await emailSignIn({ email: "AMA@example.com", password: PASSWORD }, { mailer: mail }, min(5))).toEqual({
        status: "error",
        code: "rate_limited",
      });
      // The window slides: after 15 minutes it works again.
      expect((await emailSignIn({ email: EMAIL, password: PASSWORD }, { mailer: mail }, min(16))).status).toBe("code_required");
    });

    it("limits 20 attempts per IP across emails", async () => {
      for (let i = 0; i < 20; i++) {
        await emailSignIn({ email: `u${i}@example.com`, password: PASSWORD }, { mailer: mail, ip: "1.2.3.4" }, T0);
      }
      expect(await emailSignIn({ email: "u99@example.com", password: PASSWORD }, { mailer: mail, ip: "1.2.3.4" }, T0)).toEqual({
        status: "error",
        code: "rate_limited",
      });
      expect(
        await emailSignIn({ email: "u99@example.com", password: PASSWORD }, { mailer: mail, ip: "5.6.7.8" }, T0),
      ).toEqual({ status: "error", code: "wrong_credentials" });
    });

    it("fails closed when the rate limiter throws", async () => {
      await makeUser();
      vi.spyOn(rl, "hit").mockRejectedValue(new Error("db down"));
      expect(await emailSignIn({ email: EMAIL, password: PASSWORD }, { mailer: mail, ip: "1.2.3.4" }, T0)).toEqual({
        status: "error",
        code: "rate_limited",
      });
    });

    it("rejects an over-long password as too_long", async () => {
      expect(await emailSignIn({ email: EMAIL, password: "a".repeat(1025) }, { mailer: mail }, T0)).toEqual({
        status: "error",
        code: "too_long",
      });
    });
  });

  describe("password reset", () => {
    it("unknown email returns code_sent and sends zero mails", async () => {
      expect(await startPasswordReset({ email: "ghost@example.com" }, { mailer: mail }, T0)).toEqual({ status: "code_sent" });
      expect(await startPasswordReset({ email: "not an email" }, { mailer: mail }, T0)).toEqual({ status: "code_sent" });
      expect(mail.sent).toHaveLength(0);
      expect(await prisma.otpCode.count()).toBe(0);
    });

    it("reset sets the new password, ends other sessions and signs in on this device", async () => {
      const user = await makeUser();
      const oldSession = await createSession(user.id, T0);
      const otherSession = await createSession(user.id, T0);

      expect(await startPasswordReset({ email: "  AMA@Example.com" }, { mailer: mail }, T0)).toEqual({ status: "code_sent" });
      expect(mail.sent).toHaveLength(1);
      expect(mail.sent[0].to).toBe(EMAIL);
      expect((await prisma.otpCode.findFirstOrThrow()).purpose).toBe("reset");

      const r = await completePasswordReset(
        { email: "Ama@example.com", code: "000000", newPassword: "fresh-plantain-9" },
        { mailer: mail },
        min(1),
      );
      expect(r.status).toBe("signed_in");
      if (r.status !== "signed_in") return;
      expect(await getUserBySessionToken(oldSession, min(1))).toBeNull();
      expect(await getUserBySessionToken(otherSession, min(1))).toBeNull();
      expect((await getUserBySessionToken(r.sessionToken, min(1)))?.id).toBe(user.id);
      expect(await prisma.session.count()).toBe(1);
      expect(await isTrustedDevice(user.id, r.deviceToken, min(2))).toBe(true);

      const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(await verifyPassword("fresh-plantain-9", updated.passwordHash!)).toBe(true);
      expect(await verifyPassword(PASSWORD, updated.passwordHash!)).toBe(false);
    });

    it("rejects weak new passwords without burning the code, and a wrong code", async () => {
      await makeUser();
      await startPasswordReset({ email: EMAIL }, { mailer: mail }, T0);
      const ctx = { mailer: mail };
      expect(await completePasswordReset({ email: EMAIL, code: "000000", newPassword: "short" }, ctx, min(1))).toEqual({
        status: "error",
        code: "too_short",
      });
      expect(await completePasswordReset({ email: EMAIL, code: "000000", newPassword: "password123" }, ctx, min(1))).toEqual({
        status: "error",
        code: "too_common",
      });
      expect(
        await completePasswordReset({ email: EMAIL, code: "000000", newPassword: "a".repeat(1025) }, ctx, min(1)),
      ).toEqual({ status: "error", code: "too_long" });
      expect(await completePasswordReset({ email: EMAIL, code: "999999", newPassword: "fresh-plantain-9" }, ctx, min(1))).toEqual({
        status: "error",
        code: "invalid_code",
      });
      expect(
        (await completePasswordReset({ email: EMAIL, code: "000000", newPassword: "fresh-plantain-9" }, ctx, min(1))).status,
      ).toBe("signed_in");
    });
  });

  describe("sign-out everywhere", () => {
    it("clears all the user's sessions and trusted devices, leaving other users alone", async () => {
      const user = await makeUser();
      const other = await makeUser("kofi@example.com");
      const s1 = await createSession(user.id, T0);
      await createSession(user.id, T0);
      const d1 = await trustDevice(user.id, T0);
      const otherSession = await createSession(other.id, T0);
      const otherDevice = await trustDevice(other.id, T0);

      await signOutEverywhere(user.id);

      expect(await getUserBySessionToken(s1, min(1))).toBeNull();
      expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
      expect(await isTrustedDevice(user.id, d1, min(1))).toBe(false);
      expect((await getUserBySessionToken(otherSession, min(1)))?.id).toBe(other.id);
      expect(await isTrustedDevice(other.id, otherDevice, min(1))).toBe(true);
    });
  });
});
