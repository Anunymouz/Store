import { StickyAction } from "@/components/StickyAction";
import { Button } from "@/components/ui/Button";
import { ChoiceChip } from "@/components/ui/ChoiceChip";
import { Notice } from "@/components/ui/Notice";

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

function Group({ legend, hint, children }: { legend: string; hint: string; children: React.ReactNode }) {
  const hintId = `coverage-${legend.toLowerCase().replace(/\W+/g, "-")}-hint`;
  return (
    <fieldset aria-describedby={hintId} className="flex min-w-0 flex-col gap-3">
      <legend className="font-display mb-1 text-[20px] text-ink">{legend}</legend>
      <p id={hintId} className="text-sm text-muted">
        {hint}
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

/**
 * Categories / wholesale / regions chip pickers of /seller/coverage. `action` is `saveCoverage`.
 * Wholesale chips repeat the category names, so each carries a hidden "wholesale" in its name.
 */
export function CoverageForm({
  action,
  submitLabel,
  importer,
  categories,
  regions,
  defaults,
  error,
}: {
  action: (formData: FormData) => Promise<void>;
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
    <form action={action} className="flex flex-col gap-8">
      {error ? <Notice tone="alert">{error}</Notice> : null}
      <Group legend="Categories" hint="Pick at least one.">
        {categories.map((c) => (
          <ChoiceChip key={c.id} type="checkbox" id={`cat-${c.id}`} name="category" value={c.id} label={c.name} defaultChecked={cats.has(c.id)} />
        ))}
      </Group>
      {importer ? (
        <p className="rounded-card bg-surface p-4 text-muted">Importers cover All Ghana, with every category set to bulk.</p>
      ) : (
        <>
          <Group legend="Wholesale too" hint="Categories where you also sell in bulk. Optional.">
            {categories.map((c) => (
              <ChoiceChip
                key={c.id}
                type="checkbox"
                id={`bulk-${c.id}`}
                name="bulk"
                value={c.id}
                label={c.name}
                srSuffix="wholesale"
                defaultChecked={bulk.has(c.id)}
              />
            ))}
          </Group>
          <Group legend="Regions" hint="Pick at least one, or All Ghana.">
            <ChoiceChip type="checkbox" id="all-regions" name="allRegions" label="All Ghana" defaultChecked={defaults?.allRegions} />
            {regions.map((r) => (
              <ChoiceChip key={r.id} type="checkbox" id={`reg-${r.id}`} name="region" value={r.id} label={r.name} defaultChecked={regs.has(r.id)} />
            ))}
          </Group>
        </>
      )}
      <StickyAction>
        <Button type="submit" size="lg" className="w-full lg:w-auto">
          {submitLabel}
        </Button>
      </StickyAction>
    </form>
  );
}
