import Link from "next/link";
import type { Role } from "@prisma/client";
import { signInAction, signUpAction } from "@/app/auth/actions";
import { stepUrl } from "@/app/auth/steps";
import { EmailStep } from "@/components/auth/EmailStep";
import { CardMessage, CardTitle, PlaceFields, type Place } from "@/components/auth/parts";
import { EmailDivider, ProviderButtons, type Providers } from "@/components/auth/ProviderButtons";
import { RoleTiles } from "@/components/auth/RoleTiles";

/** Sign in | Create account, as links so each tab is its own URL (`?auth=signin|signup`). */
export function ChooseTabs({ mode, place }: { mode: "signin" | "signup"; place: Place }) {
  const tab = (m: "signin" | "signup", label: string) => {
    const on = m === mode;
    return (
      <Link
        href={stepUrl(place.here, m, { next: place.next })}
        replace
        scroll={false}
        aria-current={on ? "page" : undefined}
        className={`flex min-h-11 items-center rounded-pill px-4 text-[14px] no-underline transition-colors ${
          on ? "bg-white font-bold text-ink shadow-[0_2px_8px_rgba(15,46,42,.12)]" : "font-semibold text-muted hover:text-ink"
        }`}
      >
        {label}
      </Link>
    );
  };
  return (
    <nav aria-label="Sign in or create an account" className="flex w-fit rounded-pill bg-ink/[.07] p-1">
      {tab("signin", "Sign in")}
      {tab("signup", "Create account")}
    </nav>
  );
}

/** The card's first screen: Google / Apple, or email + password. Create account also asks for the role. */
export function ChooseStep({
  mode,
  place,
  providers,
  email,
  role,
  error,
  notice,
}: {
  mode: "signin" | "signup";
  place: Place;
  providers: Providers;
  email?: string;
  role?: Role;
  error?: string;
  notice?: string;
}) {
  const returnTo = place.next ?? place.here;
  const messages = (
    <>
      {error ? <CardMessage tone="error">{error}</CardMessage> : null}
      {notice ? <CardMessage tone="notice">{notice}</CardMessage> : null}
    </>
  );

  if (mode === "signup") {
    return (
      <form action={signUpAction} className="flex flex-col gap-3.5">
        <PlaceFields {...place} />
        <CardTitle>What brings you to Needam?</CardTitle>
        {messages}
        <RoleTiles selected={role ?? "BUYER"} />
        <ProviderButtons providers={providers} returnTo={returnTo} />
        <EmailDivider />
        <EmailStep mode="signup" email={email} />
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      <CardTitle>Welcome back</CardTitle>
      {messages}
      <ProviderButtons providers={providers} returnTo={returnTo} />
      <EmailDivider />
      <form action={signInAction}>
        <PlaceFields {...place} />
        <EmailStep mode="signin" email={email} resetHref={stepUrl(place.here, "reset", { next: place.next })} />
      </form>
    </div>
  );
}
