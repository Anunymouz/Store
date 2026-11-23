import { Suspense } from "react";
import { readFlowCookies } from "@/app/auth/flow-cookies";
import { authMessage, authNotice, closeHref, hereFrom, parseStep } from "@/app/auth/steps";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { ChooseStep, ChooseTabs } from "@/components/auth/ChooseStep";
import { CodeBack, CodeStep } from "@/components/auth/CodeStep";
import type { Place } from "@/components/auth/parts";
import { ResetStep } from "@/components/auth/ResetStep";
import { RoleStep } from "@/components/auth/RoleStep";
import { safeNext } from "@/lib/auth/guards";
import { providerEnabled } from "@/lib/auth/oauth";
import { currentUser } from "@/lib/auth/session";

type SearchParams = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * The `@auth` slot: renders the auth card over whatever page is showing when the URL has `?auth=<step>`.
 * As a page segment it re-renders on every navigation, so the step always matches the URL and the
 * short-lived flow cookies. Nothing renders without `?auth=`.
 */
export function AuthSlot(props: { segments?: Promise<string[] | undefined>; searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={null}>
      <AuthCard {...props} />
    </Suspense>
  );
}

async function AuthCard({ segments, searchParams }: { segments?: Promise<string[] | undefined>; searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  let step = parseStep(one(sp.auth));
  if (!step) return null;

  const here = safeNext(hereFrom(await segments, sp)) ?? "/";
  const next = safeNext(one(sp.next));
  const place: Place = { here, next };
  const user = await currentUser();
  if (user && step !== "role") return null; // already signed in
  if (step === "role") {
    if (!user) step = "signin";
    else if (user.primaryRole) return null;
  }

  const error = authMessage(one(sp.error));
  const notice = authNotice(one(sp.notice));
  const close = closeHref(here, next);

  if (step === "role") {
    return (
      <AuthDialog closeHref={close} stepKey="role">
        <RoleStep place={place} error={error} />
      </AuthDialog>
    );
  }

  const { email, flow } = await readFlowCookies();
  if (step === "code") {
    return (
      <AuthDialog closeHref={close} stepKey="code" lead={<CodeBack flow={flow} place={place} />}>
        <CodeStep flow={flow} email={email} place={place} error={error} notice={notice} />
      </AuthDialog>
    );
  }
  if (step === "reset") {
    return (
      <AuthDialog closeHref={close} stepKey="reset" lead={<CodeBack flow={{ kind: "signin" }} place={place} />}>
        <ResetStep place={place} email={email} error={error} />
      </AuthDialog>
    );
  }

  const providers = { google: providerEnabled("google"), apple: providerEnabled("apple") };
  return (
    <AuthDialog closeHref={close} stepKey={step} lead={<ChooseTabs mode={step} place={place} />}>
      <ChooseStep
        mode={step}
        place={place}
        providers={providers}
        email={email}
        role={flow?.kind === "signup" ? flow.role : undefined}
        error={error}
        notice={notice}
      />
    </AuthDialog>
  );
}
