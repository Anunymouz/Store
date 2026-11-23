import { startResetAction } from "@/app/auth/actions";
import { CardMessage, CardTitle, PlaceFields, fieldClass, primaryButtonClass, srOnly, type Place } from "@/components/auth/parts";

/** "Forgot password?": ask for the email; the code step then takes the code and the new password. */
export function ResetStep({ place, email, error }: { place: Place; email?: string; error?: string }) {
  return (
    <form action={startResetAction} className="flex flex-col gap-3.5">
      <PlaceFields {...place} />
      <CardTitle>Reset your password</CardTitle>
      <p className="text-[15px] leading-relaxed text-muted">Enter your account email and we&apos;ll send you a code.</p>
      {error ? <CardMessage tone="error">{error}</CardMessage> : null}
      <label htmlFor="auth-reset-email" className={srOnly}>
        Email
      </label>
      <input
        id="auth-reset-email"
        name="email"
        type="email"
        autoComplete="username"
        placeholder="you@example.com"
        defaultValue={email}
        required
        data-autofocus
        className={fieldClass}
      />
      <button type="submit" className={primaryButtonClass}>
        Send code
      </button>
    </form>
  );
}
