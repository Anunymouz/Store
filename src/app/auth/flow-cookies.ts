import { cookies } from "next/headers";
import { flowValue, parseFlow, type Flow } from "@/app/auth/steps";

/**
 * Short-lived, httpOnly cookies that carry the auth card between steps without putting anything in the URL:
 * the email being signed in or up, which flow the code step finishes, and the sign-up's pendingToken.
 */
export const PENDING_COOKIE = "nd_pending";
export const EMAIL_COOKIE = "nd_auth_email";
export const FLOW_COOKIE = "nd_auth_flow";
const FLOW_COOKIES = [PENDING_COOKIE, EMAIL_COOKIE, FLOW_COOKIE] as const;

const MAX_EMAIL_LENGTH = 320;
const options = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 15 * 60,
});

export async function setFlowCookies(v: { email?: string; flow?: Flow; pendingToken?: string }): Promise<void> {
  const store = await cookies();
  if (v.email !== undefined) {
    const email = v.email.trim();
    if (email && email.length <= MAX_EMAIL_LENGTH) store.set(EMAIL_COOKIE, email, options());
    else store.delete(EMAIL_COOKIE);
  }
  if (v.flow) store.set(FLOW_COOKIE, flowValue(v.flow), options());
  if (v.pendingToken) store.set(PENDING_COOKIE, v.pendingToken, options());
}

export async function readFlowCookies(): Promise<{ email?: string; flow: Flow | null; pendingToken?: string }> {
  const store = await cookies();
  return {
    email: store.get(EMAIL_COOKIE)?.value,
    flow: parseFlow(store.get(FLOW_COOKIE)?.value),
    pendingToken: store.get(PENDING_COOKIE)?.value,
  };
}

export async function clearPendingCookie(): Promise<void> {
  (await cookies()).delete(PENDING_COOKIE);
}

export async function clearFlowCookies(): Promise<void> {
  const store = await cookies();
  for (const name of FLOW_COOKIES) store.delete(name);
}
