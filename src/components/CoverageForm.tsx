import { Button } from "@/components/Button";

type Option = { id: string; name: string };

export const COVERAGE_ERRORS: Record<string, string> = {
  no_category: "Pick at least one category.",
  unknown_category: "One of those categories isn't available. Please pick again.",
  unknown_region: "One of those regions isn't available. Please pick again.",
  no_region: "Pick at least one region, or choose All Ghana.",
};

export type CoverageDefaults = {
  categoryIds: string[];
  bulkCategoryIds: string[];
  regionIds: string[];
  allRegions: boolean;
};

/**
 * Categories / regions / bulk form shared by onboarding and /seller/coverage.
 * `action` is `saveCoverage`; `errorPath` is where it sends the user back on a validation error.
 */
export function CoverageForm({
  action,
  errorPath,
  submitLabel,
  importer,
  categories,
  regions,
  defaults,
  error,
}: {
  action: (formData: FormData) => Promise<void>;
  errorPath: "/onboarding" | "/seller/coverage";
  submitLabel: string;
  importer: boolean;
  categories: Option[];
  regions: Option[];
  defaults?: CoverageDefaults;
  error?: string;
}) {
  const cats = new Set(defaults?.categoryIds);
  const bulk = new Set(defaults?.bulkCategoryIds);
  const regs = new Set(defaults?.regionIds);
  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="errorPath" value={errorPath} />
      {error ? (
        <p role="alert" className="rounded-lg bg-white p-3 font-bold text-ink ring-2 ring-amber">
          {error}
        </p>
      ) : null}
      <fieldset className="flex flex-col">
        <legend className="mb-1 font-bold">Categories (pick at least one)</legend>
        {categories.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-x-4">
            <label htmlFor={`cat-${c.id}`} className="flex min-h-11 items-center gap-3">
              <input id={`cat-${c.id}`} type="checkbox" name="category" value={c.id} defaultChecked={cats.has(c.id)} className="h-5 w-5 accent-teal" />
              {c.name}
            </label>
            {importer ? null : (
              <label htmlFor={`bulk-${c.id}`} className="flex min-h-11 items-center gap-2 text-sm text-muted">
                <input id={`bulk-${c.id}`} type="checkbox" name="bulk" value={c.id} defaultChecked={bulk.has(c.id)} className="h-5 w-5 accent-teal" />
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
            <input id="all-regions" type="checkbox" name="allRegions" defaultChecked={defaults?.allRegions} className="h-5 w-5 accent-teal" />
            All Ghana
          </label>
          {regions.map((r) => (
            <label key={r.id} htmlFor={`reg-${r.id}`} className="flex min-h-11 items-center gap-3">
              <input id={`reg-${r.id}`} type="checkbox" name="region" value={r.id} defaultChecked={regs.has(r.id)} className="h-5 w-5 accent-teal" />
              {r.name}
            </label>
          ))}
        </fieldset>
      )}
      <Button type="submit">{submitLabel}</Button>
    </form>
  );
}
