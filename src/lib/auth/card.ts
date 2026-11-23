/** The auth card's steps (`?auth=<step>`) and the request header the proxy uses to tell guards it is open. */

export const AUTH_STEPS = ["signin", "signup", "code", "role", "reset"] as const;
export type AuthStep = (typeof AUTH_STEPS)[number];

/** Set by src/proxy.ts from the request's own `?auth=` (any incoming copy is dropped first). */
export const AUTH_STEP_HEADER = "x-nd-auth-step";

export function parseStep(v: unknown): AuthStep | null {
  return typeof v === "string" && (AUTH_STEPS as readonly string[]).includes(v) ? (v as AuthStep) : null;
}
