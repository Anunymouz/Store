import { scryptSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { COMMON_PASSWORDS } from "@/lib/auth/common-passwords";

describe("password hashing", () => {
  it("produces salted scrypt strings that differ per call", async () => {
    const a = await hashPassword("kumasi-sofa-22");
    const b = await hashPassword("kumasi-sofa-22");
    expect(a).not.toBe(b);
    expect(a).toMatch(/^scrypt\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
  });

  it("pins the scrypt parameters (N=16384, r=8, p=1, 64-byte key, 16-byte salt)", async () => {
    const [, saltB64, hashB64] = (await hashPassword("kumasi-sofa-22")).split("$");
    const salt = Buffer.from(saltB64, "base64");
    expect(salt.length).toBe(16);
    const expected = scryptSync("kumasi-sofa-22", salt, 64, { N: 16384, r: 8, p: 1 });
    expect(Buffer.from(hashB64, "base64").equals(expected)).toBe(true);
  });

  it("verifies right and wrong passwords", async () => {
    const h = await hashPassword("kumasi-sofa-22");
    expect(await verifyPassword("kumasi-sofa-22", h)).toBe(true);
    expect(await verifyPassword("kumasi-sofa-23", h)).toBe(false);
  });

  it("returns false (never throws) on malformed stored strings", async () => {
    for (const bad of ["", "nope", "scrypt$", "scrypt$a$", "bcrypt$a$b", "scrypt$!!$!!", "scrypt$AAAA$AAAA$x"]) {
      expect(await verifyPassword("x", bad)).toBe(false);
    }
  });
});

describe("passwordProblem", () => {
  it("flags short, common and accepts good passwords", () => {
    expect(passwordProblem("1234567")).toBe("too_short");
    expect(passwordProblem("password")).toBe("too_common");
    expect(passwordProblem("PassWord1")).toBe("too_common");
    expect(passwordProblem("12345678")).toBe("too_common");
    expect(passwordProblem("kumasi-sofa-22")).toBeNull();
  });

  it("bundles a lowercase list of about 1,000 including the required entries", () => {
    expect(COMMON_PASSWORDS.length).toBeGreaterThan(900);
    for (const p of ["password", "12345678", "qwerty123", "password1"]) {
      expect(COMMON_PASSWORDS).toContain(p);
    }
    expect(COMMON_PASSWORDS.every((p) => p === p.toLowerCase())).toBe(true);
  });
});
