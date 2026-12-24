import Link from "next/link";
import { Suspense } from "react";
import { X } from "lucide-react";
import { gutter } from "@/components/AppShell";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { newRequestHref, parseRequestDraft } from "@/lib/requests/links";
import { RequestForm } from "./request-form";

export default function NewRequestPage({ searchParams }: PageProps<"/requests/new">) {
  return (
    <main data-focus className={`${gutter} pb-6 pt-5 lg:pb-16 lg:pt-8`}>
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-5 lg:max-w-[1040px] lg:gap-8">
        <header className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-[30px] leading-tight tracking-[-0.03em] text-ink md:text-[38px]">Post a request</h1>
            <p className="text-muted">Say what you need. Sellers come to you.</p>
          </div>
          {/* The bottom bar is hidden on this page, so phones get a way out. */}
          <Link
            href="/"
            aria-label="Leave without posting"
            className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface lg:hidden"
          >
            <X size={22} aria-hidden="true" />
          </Link>
        </header>
        <Suspense fallback={null}>
          <NewRequest searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function NewRequest({ searchParams }: { searchParams: PageProps<"/requests/new">["searchParams"] }) {
  const draft = parseRequestDraft(await searchParams);
  await requireRole("BUYER", newRequestHref(draft)); // posting needs a role (spec §8): the role card asks for one
  const [categories, regions] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    prisma.region.findMany({
      orderBy: { name: "asc" },
      select: { id: true, slug: true, name: true, towns: { orderBy: { name: "asc" }, select: { id: true, name: true } } },
    }),
  ]);
  return (
    <RequestForm
      categories={categories}
      regions={regions}
      initialTitle={draft.title ?? ""}
      initialBudget={draft.budget ?? ""}
      initialRegionId={regions.find((r) => r.slug === draft.region)?.id ?? ""}
    />
  );
}
