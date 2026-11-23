import Link from "next/link";
import { Suspense } from "react";
import { AuthGate, GateCopy } from "@/components/auth/AuthGate";
import { buttonClass } from "@/components/ui/Button";

/**
 * What a guarded page shows under the open auth card (see requireUser / requireRole). The card does the
 * work; this keeps the page calm and gives a way home if the card is closed.
 */
export default function Unauthorized() {
  return (
    <main className="mx-auto flex min-h-[50dvh] w-full max-w-md flex-col items-start justify-center gap-3 px-4 py-12">
      <Suspense fallback={<GateCopy role={false} />}>
        <AuthGate />
      </Suspense>
      <Link href="/" className={buttonClass("outline", "md", "no-underline")}>
        Back to home
      </Link>
    </main>
  );
}
