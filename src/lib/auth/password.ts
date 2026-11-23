import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { COMMON_PASSWORD_SET } from "./common-passwords";

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number },
) => Promise<Buffer>;

const PARAMS = { N: 16384, r: 8, p: 1 };
const KEY_LEN = 64;
const SALT_LEN = 16;
export const MIN_PASSWORD_LENGTH = 8;

/** Returns "scrypt$<saltB64>$<hashB64>". */
export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(SALT_LEN);
  const hash = await scrypt(plain, salt, KEY_LEN, PARAMS);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

/** Constant-time check. Returns false (never throws) on a malformed stored string. */
export async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  try {
    const parts = stored.split("$");
    if (parts.length !== 3 || parts[0] !== "scrypt") return false;
    const salt = Buffer.from(parts[1], "base64");
    const expected = Buffer.from(parts[2], "base64");
    if (salt.length === 0 || expected.length !== KEY_LEN) return false;
    const actual = await scrypt(plain, salt, KEY_LEN, PARAMS);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function passwordProblem(plain: string): "too_short" | "too_common" | null {
  if (plain.length < MIN_PASSWORD_LENGTH) return "too_short";
  if (COMMON_PASSWORD_SET.has(plain.toLowerCase())) return "too_common";
  return null;
}
