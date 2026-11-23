import Link from "next/link";
import { fieldClass, primaryButtonClass, srOnly, textLinkClass } from "@/components/auth/parts";

/** Email + password fields of the sign-in and create-account tabs (inside the tab's form). */
export function EmailStep({ mode, email, resetHref }: { mode: "signin" | "signup"; email?: string; resetHref?: string }) {
  const signup = mode === "signup";
  return (
    <div className="flex flex-col gap-2.5">
      <label htmlFor="auth-email" className={srOnly}>
        Email
      </label>
      <input
        id="auth-email"
        name="email"
        type="email"
        autoComplete={signup ? "email" : "username"}
        placeholder="you@example.com"
        defaultValue={email}
        required
        data-autofocus={signup ? undefined : true}
        className={fieldClass}
      />
      <label htmlFor="auth-password" className={srOnly}>
        {signup ? "Create a password" : "Password"}
      </label>
      <input
        id="auth-password"
        name="password"
        type="password"
        autoComplete={signup ? "new-password" : "current-password"}
        placeholder={signup ? "Create a password (8+ characters)" : "Password"}
        minLength={signup ? 8 : undefined}
        maxLength={1024}
        required
        className={fieldClass}
      />
      {resetHref ? (
        <Link href={resetHref} replace scroll={false} className={`${textLinkClass} self-end text-[14px]`}>
          Forgot password?
        </Link>
      ) : null}
      <button type="submit" className={`${primaryButtonClass} ${resetHref ? "" : "mt-1.5"}`}>
        {signup ? "Continue" : "Sign in"}
      </button>
    </div>
  );
}
