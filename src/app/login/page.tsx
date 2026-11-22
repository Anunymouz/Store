import { Suspense } from "react";
import { lookup } from "@/lib/lookup";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { safeNext } from "@/lib/auth/guards";
import { requestCode } from "./actions";
import { LOGIN_ERRORS } from "./errors";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-8">
      <h1 className="mb-2 text-3xl font-bold text-teal">Sign in</h1>
      <p className="mb-6 text-muted">Enter your phone number and we&apos;ll text you a code.</p>
      <Suspense fallback={null}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginForm({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  const error = lookup(LOGIN_ERRORS, sp.error);
  const next = safeNext(sp.next);
  return (
    <form action={requestCode} className="flex flex-col gap-4">
      {error ? (
        <p role="alert" className="rounded-lg bg-white p-3 font-bold text-ink ring-2 ring-amber">
          {error}
        </p>
      ) : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field
        label="Phone number"
        id="phone"
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="024 412 3456"
        required
      />
      <Button type="submit">Send code</Button>
    </form>
  );
}
