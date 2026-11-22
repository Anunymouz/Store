import Link from "next/link";
import { lookup } from "@/lib/lookup";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/Button";
import { currentUser } from "@/lib/auth/session";
import { CONDITION_LABEL } from "@/lib/requests/format";
import { getListing } from "@/lib/listings/service";
import { formatPesewas } from "@/lib/money";
import { chatAboutListingAction } from "../actions";

const ERRORS: Record<string, string> = {
  forbidden: "You can't start a chat about your own listing.",
  not_found: "That listing is no longer available.",
};

export default function ListingPage({ params, searchParams }: PageProps<"/listings/[id]">) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <ListingContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ListingContent({
  params,
  searchParams,
}: {
  params: PageProps<"/listings/[id]">["params"];
  searchParams: PageProps<"/listings/[id]">["searchParams"];
}) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const [jar, hdrs, user] = [await cookies(), await headers(), await currentUser()];
  const listing = await getListing(
    id,
    { actorKey: user?.id ?? jar.get("aid")?.value ?? "anonymous", userAgent: hdrs.get("user-agent") },
    user?.id,
  );
  if (!listing) notFound();

  const sold = listing.status === "SOLD";
  const isOwner = user?.id === listing.seller.id;
  const place = [listing.town?.name, listing.region.name].filter(Boolean).join(", ");
  const error = lookup(ERRORS, sp.error);
  const facts: [string, string][] = [
    ["Condition", CONDITION_LABEL[listing.condition]],
    ["Category", listing.category.name],
    ["Where", place],
    ["Seller", listing.seller.name ?? "Seller"],
  ];

  return (
    <article className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm">
      {error ? (
        <p role="alert" className="rounded-lg bg-mint p-3 font-bold ring-2 ring-amber">
          {error}
        </p>
      ) : null}
      {listing.photos.length > 0 ? (
        <ul className="flex gap-2 overflow-x-auto">
          {listing.photos.map((p) => (
            <li key={p.id} className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="h-64 w-64 max-w-[80vw] rounded-lg object-cover" />
            </li>
          ))}
        </ul>
      ) : null}
      <header className="flex flex-col gap-2">
        {sold ? <span className="w-fit rounded-full bg-ink/10 px-3 py-1 text-sm font-bold">Sold</span> : null}
        <h1 className="break-words text-2xl font-bold text-teal">{listing.title}</h1>
        <p className="text-2xl font-bold">{formatPesewas(listing.pricePesewas)}</p>
      </header>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="break-words font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      {listing.description ? <p className="whitespace-pre-line break-words">{listing.description}</p> : null}
      {sold ? (
        <p className="rounded-lg bg-mint p-3">This item has been sold.</p>
      ) : isOwner ? (
        <Link href="/seller/listings" className="flex min-h-11 items-center justify-center rounded-lg border border-teal font-bold text-teal">
          Manage your listings
        </Link>
      ) : (
        <form action={chatAboutListingAction}>
          <input type="hidden" name="listingId" value={listing.id} />
          <Button type="submit" className="w-full">
            Chat with seller
          </Button>
        </form>
      )}
    </article>
  );
}
