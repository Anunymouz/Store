import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import type { BrowseParams } from "@/lib/browse-params";

type Option = { id: string; name: string };
type RegionOption = { slug: string; name: string };

const input = "min-h-[44px] w-full min-w-0 rounded-xl border border-field bg-white px-3 text-ink placeholder:text-muted";

/**
 * GET form over the same params the home page reads. `region` is a region slug, the same value the search
 * pill's "Where" sends. `idPrefix` keeps ids unique when rendered twice (sidebar + sheet).
 */
export function FilterForm({
  idPrefix,
  params,
  categories,
  regions,
}: {
  idPrefix: string;
  params: BrowseParams;
  categories: Option[];
  regions: RegionOption[];
}) {
  const cedis = (p?: number) => (p === undefined ? "" : String(p / 100));
  return (
    <form action="/listings" method="get" className="flex flex-col gap-4">
      {params.q ? <input type="hidden" name="q" value={params.q} /> : null}
      <Select label="Category" id={`${idPrefix}-category`} name="category" defaultValue={params.categoryId ?? ""}>
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <Select label="Region" id={`${idPrefix}-region`} name="region" defaultValue={params.region ?? ""}>
        <option value="">All regions</option>
        {regions.map((r) => (
          <option key={r.slug} value={r.slug}>
            {r.name}
          </option>
        ))}
      </Select>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-bold">Price (GH₵)</legend>
        <div className="grid grid-cols-2 gap-2">
          <input aria-label="Minimum price" name="min" inputMode="decimal" placeholder="Min" defaultValue={cedis(params.minPricePesewas)} className={input} />
          <input aria-label="Maximum price" name="max" inputMode="decimal" placeholder="Max" defaultValue={cedis(params.maxPricePesewas)} className={input} />
        </div>
      </fieldset>
      <Select label="Condition" id={`${idPrefix}-condition`} name="condition" defaultValue={params.condition ?? ""}>
        <option value="">New or used</option>
        <option value="NEW">New</option>
        <option value="USED">Used</option>
      </Select>
      <Button type="submit">Show results</Button>
      <Link href={params.q ? `/listings?q=${encodeURIComponent(params.q)}` : "/listings"} className="flex min-h-11 items-center justify-center text-[15px] font-semibold">
        Clear filters
      </Link>
    </form>
  );
}
