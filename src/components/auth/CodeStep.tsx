import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { completeResetAction, resendCodeAction, verifySignInAction, verifySignUpAction } from "@/app/auth/actions";
import { maskEmail, stepUrl, type Flow } from "@/app/auth/steps";
import { CodeInput } from "@/components/auth/CodeInput";
import { ResendCode } from "@/components/auth/ResendCode";
import {
  CardMessage,
  CardTitle,
  PlaceFields,
  fieldClass,
  primaryButtonClass,
  srOnly,
  type Place,
} from "@/components/auth/parts";

const RESET_SENT = "If an account exists for that email, we sent a code.";

/** Back to the screen this code step came from. */
export function CodeBack({ flow, place }: { flow: Flow | null; place: Place }) {
  const to = flow?.kind === "signup" ? "signup" : flow?.kind === "reset" ? "reset" : "signin";
  return (
    <Link
      href={stepUrl(place.here, to, { next: place.next })}
      replace
      scroll={false}
      aria-label="Back"
      className="flex size-11 items-center justify-center rounded-pill bg-ink/[.07] text-ink transition-colors hover:bg-ink/[.12] active:bg-ink/[.16]"
    >
      <ChevronLeft size={20} strokeWidth={2.2} aria-hidden="true" />
    </Link>
  );
}

/** "Check your email": the 6-digit code, plus the name on sign-up or a new password on reset. */
export function CodeStep({
  flow,
  email,
  place,
  error,
  notice,
}: {
  flow: Flow | null;
  email?: string;
  place: Place;
  error?: string;
  notice?: string;
}) {
  if (!flow || !email) {
    return (
      <div className="flex flex-col gap-3">
        <CardTitle>Let&apos;s start again</CardTitle>
        <p className="text-[15px] leading-relaxed text-muted">That code step has expired. Sign in or create your account again.</p>
        <Link href={stepUrl(place.here, "signin", { next: place.next })} replace scroll={false} className={primaryButtonClass}>
          Back to sign in
        </Link>
      </div>
    );
  }

  const action =
    flow.kind === "signup" ? verifySignUpAction : flow.kind === "reset" ? completeResetAction : verifySignInAction;
  const submit =
    flow.kind === "signup" ? "Verify and continue" : flow.kind === "reset" ? "Save password and sign in" : "Verify and sign in";

  return (
    <div className="flex flex-col gap-4">
      <CardTitle>Check your email</CardTitle>
      <p className="text-[15px] leading-relaxed text-muted">
        {flow.kind === "reset" ? (
          <>
            {RESET_SENT} Check <strong className="text-ink">{maskEmail(email)}</strong>; the code expires in 10 minutes.
          </>
        ) : (
          <>
            We sent a 6-digit code to <strong className="text-ink">{maskEmail(email)}</strong>. It expires in 10 minutes.
          </>
        )}
      </p>
      {error ? <CardMessage tone="error">{error}</CardMessage> : null}
      {notice ? <CardMessage tone="notice">{notice}</CardMessage> : null}
      <form action={action} className="flex flex-col gap-3.5">
        <PlaceFields {...place} />
        <label htmlFor="auth-code" className={srOnly}>
          6-digit code
        </label>
        <CodeInput id="auth-code" name="code" />
        {flow.kind === "signup" ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="auth-name" className="text-[13px] font-semibold">
              Your name
            </label>
            <input id="auth-name" name="name" autoComplete="name" placeholder="Ama Mensah" required minLength={2} maxLength={60} className={fieldClass} />
          </div>
        ) : null}
        {flow.kind === "reset" ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="auth-new-password" className="text-[13px] font-semibold">
              New password
            </label>
            <input
              id="auth-new-password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="8+ characters"
              minLength={8}
              maxLength={1024}
              required
              className={fieldClass}
            />
          </div>
        ) : null}
        <button type="submit" className={primaryButtonClass}>
          {submit}
        </button>
      </form>
      <ResendCode key={notice ?? "first"} action={resendCodeAction}>
        <PlaceFields {...place} />
      </ResendCode>
    </div>
  );
}
