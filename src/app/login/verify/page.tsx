import { Suspense } from "react";
import { lookup } from "@/lib/lookup";
import Link from "next/link";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { safeNext } from "@/lib/auth/guards";
import { verifyCode } from "../actions";
import { LOGIN_ERRORS } from "../errors";

export default function VerifyPage({ searchParams }: PageProps<"/login/verify">) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-8">
      <h1 className="mb-2 text-3xl font-bold text-teal">Enter your code</h1>
      <Suspense fallback={null}>
        <VerifyForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function VerifyForm({ searchParams }: { searchParams: PageProps<"/login/verify">["searchParams"] }) {
  const sp = await searchParams;
  const phone = typeof sp.phone === "string" ? sp.phone : "";
  const error = lookup(LOGIN_ERRORS, sp.error);
  const next = safeNext(sp.next);
  const back = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
  return (
    <>
      <p className="mb-6 text-muted">We sent a 6-digit code to {phone || "your phone"}.</p>
      <form action={verifyCode} className="flex flex-col gap-4">
        {error ? (
          <p role="alert" className="rounded-lg bg-white p-3 font-bold text-ink ring-2 ring-amber">
            {error}
          </p>
        ) : null}
        <input type="hidden" name="phone" value={phone} />
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <Field
          label="6-digit code"
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
        />
        <Button type="submit">Verify</Button>
      </form>
      <p className="mt-6">
        <Link href={back} className="inline-flex min-h-11 items-center text-teal underline">
          Use a different number or get a new code
        </Link>
      </p>
    </>
  );
}
