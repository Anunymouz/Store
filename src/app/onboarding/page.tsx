import { Suspense } from "react";
import { redirect } from "next/navigation";
import { authRedirectUrl, requireUser } from "@/lib/auth/guards";

/**
 * Plan 1's onboarding page. The auth card now asks for the role and /seller/coverage sets coverage, so old
 * links land where that happens.
 */
export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <Onboarding />
    </Suspense>
  );
}

async function Onboarding(): Promise<never> {
  const user = await requireUser("/");
  if (!user.primaryRole) redirect(authRedirectUrl("role", "/"));
  redirect(user.roles.includes("SELLER") || user.roles.includes("IMPORTER") ? "/seller/coverage" : "/");
}
