"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { authCtx } from "@/app/auth/request-context";
import { clearFlowCookies, clearPendingCookie, readFlowCookies, setFlowCookies } from "@/app/auth/flow-cookies";
import { stepUrl, type AuthStep } from "@/app/auth/steps";
import {
  completeEmailSignUp,
  completePasswordReset,
  completeSignInCode,
  emailSignIn,
  startEmailSignUp,
  startPasswordReset,
} from "@/lib/auth/account";
import { setDeviceCookie } from "@/lib/auth/devices";
import { safeNext } from "@/lib/auth/guards";
import {
  SESSION_COOKIE,
  clearSessionCookie,
  currentUser,
  destroySession,
  setSessionCookie,
} from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { choosePrimaryRole } from "@/lib/users/onboarding";

/**
 * Server actions behind the auth card. Each reads `here` (the page under the card) and `next` (where to go
 * after signing in), both run through safeNext, and either redirects to the next step on the same page
 * (`?auth=<step>`) or, once signed in, to `next` (else the page itself). The email, the flow and the sign-up's
 * pendingToken travel in short-lived httpOnly cookies, never in the URL. Forms post here with or without JS.
 */

const ROLES: Role[] = ["BUYER", "SELLER", "IMPORTER"];

const str = (fd: FormData, key: string): string => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};
const codeOf = (fd: FormData) => str(fd, "code").replace(/\s+/g, "");

function place(fd: FormData) {
  const next = safeNext(str(fd, "next"));
  const here = safeNext(str(fd, "here")) ?? "/";
  const step = (s: AuthStep, extra: { error?: string; notice?: string } = {}) => stepUrl(here, s, { next, ...extra });
  return { next, here, step, done: next ?? here };
}

const isSeller = (role: Role | null | undefined) => role === "SELLER" || role === "IMPORTER";

/** Signed in: session + (re)set device cookie so it slides with the trust window; the flow is over. */
async function finishSignIn(sessionToken: string, deviceToken: string | undefined): Promise<void> {
  await setSessionCookie(sessionToken);
  if (deviceToken) await setDeviceCookie(deviceToken);
  await clearFlowCookies();
}

export async function signUpAction(fd: FormData): Promise<void> {
  const { step } = place(fd);
  const email = str(fd, "email");
  const role = ROLES.find((r) => r === str(fd, "role"));
  await setFlowCookies({ email, flow: role ? { kind: "signup", role } : undefined });
  if (!role) redirect(step("signup", { error: "invalid_role" }));

  const result = await startEmailSignUp({ email, password: str(fd, "password"), role }, await authCtx());
  if (result.status === "error") redirect(step("signup", { error: result.code }));
  await setFlowCookies({ pendingToken: result.pendingToken });
  redirect(step("code"));
}

export async function verifySignUpAction(fd: FormData): Promise<void> {
  const { step, done } = place(fd);
  const { email, flow, pendingToken } = await readFlowCookies();
  if (!email || !pendingToken || flow?.kind !== "signup") redirect(step("code", { error: "invalid_code" }));

  const result = await completeEmailSignUp({ email, code: codeOf(fd), name: str(fd, "name"), pendingToken }, await authCtx());
  if (result.status === "error") redirect(step("code", { error: result.code }));
  await finishSignIn(result.sessionToken, result.deviceToken);
  const user = await prisma.user.findUnique({ where: { id: result.userId }, select: { primaryRole: true } });
  redirect(isSeller(user?.primaryRole) ? "/seller/coverage" : done);
}

export async function signInAction(fd: FormData): Promise<void> {
  const { step, done } = place(fd);
  const email = str(fd, "email");
  await setFlowCookies({ email, flow: { kind: "signin" } });
  await clearPendingCookie();

  const ctx = await authCtx();
  const result = await emailSignIn({ email, password: str(fd, "password") }, ctx);
  if (result.status === "error") redirect(step("signin", { error: result.code }));
  if (result.status === "code_required") redirect(step("code"));
  // signed_in means this browser's device token was trusted (checked in the service): slide it.
  await finishSignIn(result.sessionToken, ctx.deviceToken);
  redirect(done);
}

export async function verifySignInAction(fd: FormData): Promise<void> {
  const { step, done } = place(fd);
  const { email, flow } = await readFlowCookies();
  if (!email || flow?.kind !== "signin") redirect(step("code", { error: "invalid_code" }));

  const result = await completeSignInCode({ email, code: codeOf(fd) }, await authCtx());
  if (result.status === "error") redirect(step("code", { error: result.code }));
  await finishSignIn(result.sessionToken, result.deviceToken);
  redirect(done);
}

export async function startResetAction(fd: FormData): Promise<void> {
  const { step } = place(fd);
  const email = str(fd, "email");
  await setFlowCookies({ email, flow: { kind: "reset" } });
  await clearPendingCookie();
  await startPasswordReset({ email }, await authCtx()); // always code_sent
  redirect(step("code"));
}

export async function completeResetAction(fd: FormData): Promise<void> {
  const { step, done } = place(fd);
  const { email, flow } = await readFlowCookies();
  if (!email || flow?.kind !== "reset") redirect(step("code", { error: "invalid_code" }));

  const result = await completePasswordReset({ email, code: codeOf(fd), newPassword: str(fd, "password") }, await authCtx());
  if (result.status === "error") redirect(step("code", { error: result.code }));
  await finishSignIn(result.sessionToken, result.deviceToken);
  redirect(done);
}

/**
 * "Resend code": a reset is simply started again. Sign-in and sign-up codes are only sent after the password,
 * which is never stored, so those go back to their form (email kept) to send a fresh code.
 */
export async function resendCodeAction(fd: FormData): Promise<void> {
  const { step } = place(fd);
  const { email, flow } = await readFlowCookies();
  if (flow?.kind === "reset" && email) {
    await startPasswordReset({ email }, await authCtx());
    redirect(step("code", { notice: "resent" }));
  }
  redirect(step(flow?.kind === "signup" ? "signup" : "signin", { notice: "resend" }));
}

export async function chooseRoleAction(fd: FormData): Promise<void> {
  const { step, done } = place(fd);
  const user = await currentUser();
  if (!user) redirect(step("signin"));
  if (user.primaryRole) redirect(done);
  const role = ROLES.find((r) => r === str(fd, "role"));
  if (!role) redirect(step("role", { error: "invalid_role" }));
  await choosePrimaryRole(user.id, role);
  redirect(isSeller(role) ? "/seller/coverage" : done);
}

export async function logout(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await destroySession(token);
  await clearSessionCookie();
  redirect("/");
}
