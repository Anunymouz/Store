import { redirect } from "next/navigation";
import { Suspense } from "react";
import { gutter } from "@/components/AppShell";
import { requireSeller } from "@/lib/auth/guards";
import { getListingForEdit } from "@/lib/listings/service";
import { formatPesewas } from "@/lib/money";
import { ListingForm } from "../../new/listing-form";
import { listingFormOptions } from "../../new/options";

export default function EditListingPage({ params }: PageProps<"/listings/[id]/edit">) {
  return (
    <main className={`${gutter} pb-10 pt-5 lg:pb-16 lg:pt-8`}>
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-6">
        <h1 className="font-display text-[30px] leading-tight tracking-[-0.03em] text-ink md:text-[38px]">Edit listing</h1>
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <EditListing params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function EditListing({ params }: { params: PageProps<"/listings/[id]/edit">["params"] }) {
  const { id } = await params;
  const user = await requireSeller(`/listings/${encodeURIComponent(id)}/edit`);
  const [listing, options] = await Promise.all([
    getListingForEdit(id, user.id).catch((e: unknown) => {
      const code = e instanceof Error ? e.message : "";
      if (code !== "forbidden" && code !== "not_found" && code !== "invalid_state") throw e;
      redirect(`/seller/listings?error=${code}`);
    }),
    listingFormOptions(),
  ]);
  const { title, description, categoryId, condition, regionId, townId } = listing;
  const price = formatPesewas(listing.pricePesewas).replace("GH₵", "");
  return (
    <ListingForm
      {...options}
      existing={{
        id,
        values: { title, description, categoryId, condition, regionId, townId: townId ?? "", price },
        photos: listing.photos,
      }}
    />
  );
}
