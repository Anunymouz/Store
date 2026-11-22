import { Suspense } from "react";
import { lookup } from "@/lib/lookup";
import { redirect } from "next/navigation";
import { Button } from "@/components/Button";
import { COVERAGE_ERRORS, CoverageForm } from "@/components/CoverageForm";
import { Field } from "@/components/Field";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { logout } from "@/app/login/actions";
import { saveCoverage, saveProfile } from "./actions";

const ERRORS: Record<string, string> = {
  invalid_name: "Please enter your name (2 to 60 characters).",
  role: "Choose whether you mainly want to buy, sell or import.",
  ...COVERAGE_ERRORS,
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
  const error = lookup(ERRORS, sp.error);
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

  if (user.primaryRole === "BUYER") redirect("/");
  if ((await prisma.sellerCoverage.count({ where: { userId: user.id } })) > 0) redirect("/seller/feed");

  const importer = user.primaryRole === "IMPORTER";
  const [categories, regions] = await Promise.all([
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.region.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <>
      <h1 className="mb-2 text-3xl font-bold text-teal">What do you {importer ? "import" : "sell"}?</h1>
      <p className="mb-6 text-muted">We&apos;ll send you buyer requests that match.</p>
      <CoverageForm
        action={saveCoverage}
        errorPath="/onboarding"
        submitLabel="Save and continue"
        importer={importer}
        categories={categories}
        regions={regions}
        error={error}
      />
      {logoutForm}
    </>
  );
}
