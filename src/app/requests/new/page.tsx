import { Suspense } from "react";
import { gutter } from "@/components/AppShell";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { RequestForm } from "./request-form";

export default function NewRequestPage({ searchParams }: PageProps<"/requests/new">) {
  return (
    <main className={`${gutter} pb-10 pt-5 lg:pb-16 lg:pt-8`}>
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-6">
        <header className="flex flex-col gap-1.5">
          <h1 className="font-display text-[30px] leading-tight tracking-[-0.03em] text-ink md:text-[38px]">Post a request</h1>
          <p className="text-muted">Say what you need. Sellers come to you.</p>
        </header>
        <Suspense fallback={null}>
          <NewRequest searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function NewRequest({ searchParams }: { searchParams: PageProps<"/requests/new">["searchParams"] }) {
  const sp = await searchParams;
  const title = typeof sp.title === "string" ? sp.title.trim().slice(0, 120) : "";
  const next = title ? `/requests/new?title=${encodeURIComponent(title)}` : "/requests/new";
  await requireRole("BUYER", next); // posting needs a role (spec §8): the role card asks for one
  const [categories, regions] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    prisma.region.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, towns: { orderBy: { name: "asc" }, select: { id: true, name: true } } },
    }),
  ]);
  return <RequestForm categories={categories} regions={regions} initialTitle={title} />;
}
