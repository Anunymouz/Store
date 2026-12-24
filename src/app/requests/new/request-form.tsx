"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { BudgetChips } from "@/components/BudgetChips";
import { PhotoInput } from "@/components/PhotoInput";
import { StickyAction } from "@/components/StickyAction";
import { Board } from "@/components/ui/Board";
import { Button } from "@/components/ui/Button";
import { ChoiceChip } from "@/components/ui/ChoiceChip";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { MAX_PHOTOS_REQUEST } from "@/lib/config";
import { CONDITION_LABEL, NEEDED_BY_LABEL } from "@/lib/requests/format";
import { budgetLine } from "@/lib/requests/links";
import { createRequestAction, type RequestFormState } from "./actions";

type Option = { id: string; name: string };
type Region = Option & { towns: Option[] };
type NeededBy = keyof typeof NEEDED_BY_LABEL;
type Condition = keyof typeof CONDITION_LABEL;

/** One-tap places; every other region and town is behind "Another place". */
const QUICK_TOWNS = ["Accra", "Kumasi", "Tamale", "Takoradi"];
const OTHER = "other";

/**
 * Posting a request is filling in a sign: the board at the top (beside the form on laptops) shows it as it will
 * go up. Choices are chips; quantity, wholesale, details and photos wait behind one line for those who need them.
 */
export function RequestForm({
  categories,
  regions,
  initialTitle,
  initialBudget,
  initialRegionId,
}: {
  categories: Option[];
  regions: Region[];
  initialTitle: string;
  initialBudget: string;
  initialRegionId: string;
}) {
  const [state, formAction, pending] = useActionState<RequestFormState, FormData>(createRequestAction, {});
  const [title, setTitle] = useState(initialTitle);
  const [categoryId, setCategoryId] = useState("");
  const [budget, setBudget] = useState(initialBudget);
  const [neededBy, setNeededBy] = useState<NeededBy>("FLEXIBLE");
  const [condition, setCondition] = useState<Condition>("ANY");
  const [place, setPlace] = useState(initialRegionId ? OTHER : ""); // a quick town's id, OTHER, or nothing yet
  const [regionId, setRegionId] = useState(initialRegionId);
  const [townId, setTownId] = useState("");
  const [kind, setKind] = useState("RETAIL");
  const categoryTouched = useRef(false);
  const extras = useRef<HTMLDetailsElement>(null);
  const problem = useRef<HTMLDivElement>(null);

  // Suggest a category from the title (debounced) until the user picks one themselves.
  useEffect(() => {
    if (categoryTouched.current || title.trim().length < 3) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/category-suggest?title=${encodeURIComponent(title)}`, { signal: ctl.signal });
        const body: { category: Option | null } = await res.json();
        if (body.category && !categoryTouched.current) setCategoryId(body.category.id);
      } catch {
        // suggestion is best-effort
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [title]);

  // The button sits at the end of the form and the message at its top: bring the message into view.
  useEffect(() => {
    if (state.error) problem.current?.scrollIntoView({ block: "center" });
  }, [state]);

  const quickTowns = QUICK_TOWNS.flatMap((name) => {
    for (const r of regions) {
      const town = r.towns.find((t) => t.name === name);
      if (town) return [{ ...town, regionId: r.id }];
    }
    return [];
  });
  const region = regions.find((r) => r.id === regionId);
  const town = region?.towns.find((t) => t.id === townId);
  const where = [town?.name, region?.name].filter(Boolean).join(", ");

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        // Submitting it ourselves keeps every answer (and chosen photo) in place if the server sends the form
        // back: React resets a form after its `action` runs. `action` stays for a submit before hydration.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      data-request-cta
      className="grid gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,1fr)_400px]"
    >
      <section aria-label="Your sign so far" className="self-start lg:sticky lg:top-8 lg:col-start-2 lg:row-start-1">
        <Board
          size="preview"
          kind={kind === "WHOLESALE" ? "Wholesale" : "Retail"}
          where={where}
          title={title.trim() || "Your sign starts here"}
          budget={budgetLine(budget) ?? "No budget given"}
          note={NEEDED_BY_LABEL[neededBy]}
        />
      </section>

      <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">
        {state.error ? (
          <div ref={problem}>
            <Notice tone="alert">{state.error}</Notice>
          </div>
        ) : null}
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] sm:gap-4">
          <Input
            label="What do you need?"
            id="title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. 3 seater sofa"
            required
            minLength={3}
            maxLength={120}
            autoComplete="off"
            className="min-h-[52px] text-lg"
          />
          <Select
            label="Category"
            id="categoryId"
            name="categoryId"
            value={categoryId}
            onChange={(e) => {
              categoryTouched.current = true;
              setCategoryId(e.target.value);
            }}
            required
            className="min-h-[52px]"
          >
            <option value="">Choose a category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col gap-2.5">
          <Input
            label="Budget (GH₵)"
            id="budget"
            name="budget"
            inputMode="decimal"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            placeholder="The most you'd pay, e.g. 3k"
          />
          <BudgetChips value={budget} onPick={setBudget} />
        </div>

        <Choices
          legend="When do you need it?"
          name="neededBy"
          options={NEEDED_BY_LABEL}
          value={neededBy}
          onChange={setNeededBy}
        />
        <Choices legend="New or used?" name="condition" options={CONDITION_LABEL} value={condition} onChange={setCondition} />

        <div className="flex flex-col gap-4">
          <fieldset>
            <legend className="mb-1.5 text-sm font-bold">Where are you?</legend>
            <div className="flex flex-wrap gap-2">
              {quickTowns.map((t) => (
                <ChoiceChip
                  key={t.id}
                  type="radio"
                  name="place"
                  value={t.id}
                  label={t.name}
                  required
                  checked={place === t.id}
                  onChange={() => {
                    setPlace(t.id);
                    setRegionId(t.regionId);
                    setTownId(t.id);
                  }}
                />
              ))}
              <ChoiceChip
                type="radio"
                name="place"
                value={OTHER}
                label="Another place"
                required
                checked={place === OTHER}
                onChange={() => {
                  setPlace(OTHER);
                  setRegionId("");
                  setTownId("");
                }}
              />
            </div>
          </fieldset>
          {place === OTHER ? (
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
              <Select
                label="Region"
                id="regionId"
                name="regionId"
                value={regionId}
                onChange={(e) => {
                  setRegionId(e.target.value);
                  setTownId("");
                }}
                required
              >
                <option value="">Choose a region</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
              <Select label="Town" id="townId" name="townId" value={townId} onChange={(e) => setTownId(e.target.value)}>
                <option value="">{regionId ? "Any town" : "Pick a region first"}</option>
                {region?.towns.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <>
              <input type="hidden" name="regionId" value={regionId} />
              <input type="hidden" name="townId" value={townId} />
            </>
          )}
        </div>

        {/* onInvalid: the browser can only point at a bad field when the section around it is open. */}
        <details
          ref={extras}
          className="group border-t border-line"
          onInvalidCapture={() => {
            if (extras.current) extras.current.open = true;
          }}
        >
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-lg font-semibold text-teal [&::-webkit-details-marker]:hidden">
            Add photos, quantity or details
            <ChevronDown size={20} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="flex flex-col gap-5 pb-2 pt-3">
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
              <Input
                label="Quantity"
                id="quantity"
                name="quantity"
                type="number"
                inputMode="numeric"
                min={1}
                defaultValue={state.values?.quantity ?? 1}
                required
              />
              <fieldset className="flex flex-col gap-1">
                <legend className="mb-1 text-sm font-bold">Buying</legend>
                <div className="grid grid-cols-2 gap-1 rounded-pill bg-surface p-1">
                  {(
                    [
                      ["RETAIL", "Retail"],
                      ["WHOLESALE", "Wholesale"],
                    ] as const
                  ).map(([value, label]) => (
                    <ChoiceChip
                      key={value}
                      type="radio"
                      name="kind"
                      value={value}
                      label={label}
                      checked={kind === value}
                      onChange={() => setKind(value)}
                      look="segment"
                    />
                  ))}
                </div>
              </fieldset>
            </div>
            <Textarea
              label="More details"
              id="description"
              name="description"
              rows={3}
              defaultValue={state.values?.description}
              maxLength={2000}
              hint="Colour, size, model: anything a seller should know."
            />
            <div className="flex flex-col gap-1">
              <label htmlFor="photos" className="text-sm font-bold">
                Photos
              </label>
              <PhotoInput max={MAX_PHOTOS_REQUEST} />
              <p className="text-sm text-muted">Up to {MAX_PHOTOS_REQUEST} photos, 5MB each.</p>
            </div>
          </div>
        </details>

        <StickyAction>
          <Button type="submit" variant="amber" size="lg" disabled={pending} className="w-full">
            {pending ? "Putting it up…" : "Put up my sign"}
          </Button>
        </StickyAction>
      </div>
    </form>
  );
}

/** One question answered with a row of radio chips. */
function Choices<K extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: Record<K, string>;
  value: K;
  onChange: (value: K) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.entries(options) as [K, string][]).map(([k, label]) => (
          <ChoiceChip key={k} type="radio" name={name} value={k} label={label} checked={value === k} onChange={() => onChange(k)} />
        ))}
      </div>
    </fieldset>
  );
}
