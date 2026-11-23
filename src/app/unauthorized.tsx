import Link from "next/link";
import { Suspense } from "react";
import { GateRefresh } from "@/components/auth/GateRefresh";
import { buttonClass } from "@/components/ui/Button";

/**
 * What a guarded page shows under the open auth card (see requireUser). The card does the work; this keeps
 * the page calm and gives a way home if the card is closed.
 */
export default function Unauthorized() {
  return (
    <main className="mx-auto flex min-h-[50dvh] w-full max-w-md flex-col items-start justify-center gap-3 px-4 py-12">
      <h1 className="font-display text-3xl text-ink">Sign in to continue</h1>
      <p className="text-muted">This page needs a Needam account. It only takes a minute.</p>
      <Link href="/" className={buttonClass("outline", "md", "no-underline")}>
        Back to home
      </Link>
      <Suspense fallback={null}>
        <GateRefresh />
      </Suspense>
    </main>
  );
}
