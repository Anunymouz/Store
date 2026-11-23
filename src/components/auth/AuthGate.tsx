"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

/**
 * The words of the 401 placeholder under the auth card (src/app/unauthorized.tsx), matching the step it
 * holds: sign-in copy, or neutral copy while a signed-in user picks a role.
 *
 * Next keeps a 401 fallback on screen until the path changes, so once the card has done its job and closed
 * on this same path (no `?auth=` left), the page is loaded again to show what it guards. The server only
 * renders the placeholder while `?auth=` is in the URL, so this cannot loop.
 */
export function AuthGate() {
  const step = useSearchParams().get("auth");
  useEffect(() => {
    if (!step) window.location.reload();
  }, [step]);
  return <GateCopy role={step === "role"} />;
}

export function GateCopy({ role }: { role: boolean }) {
  return (
    <>
      <h1 className="font-display text-3xl text-ink">{role ? "One more step" : "Sign in to continue"}</h1>
      <p className="text-muted">
        {role ? "Choose how you'll use Needam to continue." : "This page needs a Needam account. It only takes a minute."}
      </p>
    </>
  );
}
