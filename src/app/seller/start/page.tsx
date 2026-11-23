import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Button } from "@/components/Button";
import { authRedirectUrl, requireUser } from "@/lib/auth/guards";
import { startSelling } from "./actions";

export default function StartSellingPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-8">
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
    <>
      <h1 className="text-3xl font-bold text-teal">Start selling on Needam</h1>
      <p className="text-muted">
        Tell us what you sell and where, and buyer requests that match will show up in your feed. You can also post
        listings of your own. Your buyer account stays as it is.
      </p>
      <form action={startSelling}>
        <Button type="submit">Start selling</Button>
      </form>
    </>
  );
}
