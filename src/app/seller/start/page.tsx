import { Suspense } from "react";
import { redirect } from "next/navigation";
import { gutter } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { authRedirectUrl, requireUser } from "@/lib/auth/guards";
import { startSelling } from "./actions";

export default function StartSellingPage() {
  return (
    <main className={`${gutter} pb-12 pt-6 lg:pt-12`}>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <StartSelling />
      </Suspense>
    </main>
  );
}

async function StartSelling() {
  const user = await requireUser("/seller/start");
  if (!user.primaryRole) redirect(authRedirectUrl("role", "/seller/start"));
  if (user.roles.includes("SELLER") || user.roles.includes("IMPORTER")) redirect("/seller/feed");
  return (
    <div className="flex max-w-[600px] flex-col gap-5">
      <h1 className="font-display text-balance text-[32px] leading-[1.08] tracking-[-0.03em] text-ink md:text-[44px]">
        Start selling on Needam
      </h1>
      <p className="max-w-[60ch] text-lg text-muted">
        Tell us what you sell and where, and buyer requests that match will show up in your feed. You can also post
        listings of your own. Your buyer account stays as it is.
      </p>
      <form action={startSelling}>
        <Button type="submit" size="lg">
          Start selling
        </Button>
      </form>
    </div>
  );
}
