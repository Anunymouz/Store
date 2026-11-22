import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { logout } from "@/app/login/actions";
import { saveCoverage, saveProfile } from "./actions";

const ERRORS: Record<string, string> = {
  invalid_name: "Please enter your name (2 to 60 characters).",
  role: "Choose whether you mainly want to buy, sell or import.",
  no_category: "Pick at least one category.",
  no_region: "Pick at least one region, or choose All Ghana.",
};

export default function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-8">
      <Suspense fallback={null}>
        <Onboarding searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Onboarding({ searchParams }: { searchParams: PageProps<"/onboarding">["searchParams"] }) {
  const user = await requireUser("/onboarding");
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  const alert = error ? (
    <p role="alert" className="rounded-lg bg-white p-3 font-bold text-ink ring-2 ring-amber">
      {error}
    </p>
  ) : null;

  const logoutForm = (
    <form action={logout} className="mt-8">
      <Button type="submit" variant="ghost">
        Log out
      </Button>
    </form>
  );

  if (!user.primaryRole) {
    return (
      <>
        <h1 className="mb-6 text-3xl font-bold text-teal">Welcome to Needam</h1>
        <form action={saveProfile} className="flex flex-col gap-4">
          {alert}
          <Field label="Your name" id="name" name="name" autoComplete="name" required minLength={2} maxLength={60} />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-bold">I mainly want to</legend>
            {[
              ["BUYER", "Buy"],
              ["SELLER", "Sell"],
              ["IMPORTER", "Import"],
            ].map(([value, label]) => (
              <label key={value} htmlFor={`role-${value}`} className="flex min-h-11 items-center gap-3">
                <input id={`role-${value}`} type="radio" name="role" value={value} required className="h-5 w-5 accent-teal" />
                {label}
              </label>
            ))}
          </fieldset>
          <Button type="submit">Continue</Button>
        </form>
      </>
    );
  }

  if (user.primaryRole === "BUYER") {
    return (
      <>
        <h1 className="mb-2 text-3xl font-bold text-teal">Hi {user.name}</h1>
        <p className="mb-4 text-muted">Your account is ready.</p>
        <Link href="/" className="inline-flex min-h-11 items-center text-teal underline">
          Go home
        </Link>
        {logoutForm}
      </>
    );
  }

  const importer = user.primaryRole === "IMPORTER";
  const [categories, regions] = await Promise.all([
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.region.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <>
      <h1 className="mb-2 text-3xl font-bold text-teal">What do you {importer ? "import" : "sell"}?</h1>
      <p className="mb-6 text-muted">We&apos;ll send you buyer requests that match.</p>
      <form action={saveCoverage} className="flex flex-col gap-6">
        {alert}
        <fieldset className="flex flex-col">
          <legend className="mb-1 font-bold">Categories (pick at least one)</legend>
          {categories.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-x-4">
              <label htmlFor={`cat-${c.id}`} className="flex min-h-11 items-center gap-3">
                <input id={`cat-${c.id}`} type="checkbox" name="category" value={c.id} className="h-5 w-5 accent-teal" />
                {c.name}
              </label>
              {importer ? null : (
                <label htmlFor={`bulk-${c.id}`} className="flex min-h-11 items-center gap-2 text-sm text-muted">
                  <input id={`bulk-${c.id}`} type="checkbox" name="bulk" value={c.id} className="h-5 w-5 accent-teal" />
                  I also sell wholesale/bulk
                </label>
              )}
            </div>
          ))}
        </fieldset>
        {importer ? (
          <p className="text-muted">Importers cover All Ghana, with every category set to bulk.</p>
        ) : (
          <fieldset className="flex flex-col">
            <legend className="mb-1 font-bold">Regions (pick at least one)</legend>
            <label htmlFor="all-regions" className="flex min-h-11 items-center gap-3">
              <input id="all-regions" type="checkbox" name="allRegions" className="h-5 w-5 accent-teal" />
              All Ghana
            </label>
            {regions.map((r) => (
              <label key={r.id} htmlFor={`reg-${r.id}`} className="flex min-h-11 items-center gap-3">
                <input id={`reg-${r.id}`} type="checkbox" name="region" value={r.id} className="h-5 w-5 accent-teal" />
                {r.name}
              </label>
            ))}
          </fieldset>
        )}
        <Button type="submit">Save and continue</Button>
      </form>
      {logoutForm}
    </>
  );
}
