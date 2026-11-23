import { Suspense } from "react";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { RequestForm } from "./request-form";

export default function NewRequestPage({ searchParams }: PageProps<"/requests/new">) {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-6">
      <h1 className="mb-1 text-3xl font-bold text-teal">Post a request</h1>
      <p className="mb-6 text-muted">Say what you need. Sellers come to you.</p>
      <Suspense fallback={null}>
        <NewRequest searchParams={searchParams} />
      </Suspense>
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
