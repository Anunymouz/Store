"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { PhotoInput } from "@/components/PhotoInput";
import { StickyAction } from "@/components/StickyAction";
import { Button } from "@/components/ui/Button";
import { ChoiceChip } from "@/components/ui/ChoiceChip";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { MAX_PHOTOS_REQUEST } from "@/lib/config";
import { createRequestAction, type RequestFormState } from "./actions";

type Option = { id: string; name: string };
type Region = Option & { towns: Option[] };

/** Two fields side by side from tablet up; stacked on the phone so the form stays one column. */
const pair = "grid gap-5 sm:grid-cols-2 sm:gap-4";

export function RequestForm({
  categories,
  regions,
  initialTitle,
}: {
  categories: Option[];
  regions: Region[];
  initialTitle: string;
}) {
  const [state, formAction, pending] = useActionState<RequestFormState, FormData>(createRequestAction, {});
  const [title, setTitle] = useState(initialTitle);
  const [categoryId, setCategoryId] = useState("");
  const [regionId, setRegionId] = useState("");
  const [kind, setKind] = useState("RETAIL");
  const categoryTouched = useRef(false);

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

  const towns = regions.find((r) => r.id === regionId)?.towns ?? [];

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {state.error ? <Notice tone="alert">{state.error}</Notice> : null}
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
        className="text-lg"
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
      >
        <option value="">Choose a category</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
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
      <div className={pair}>
        <Input label="Quantity" id="quantity" name="quantity" type="number" inputMode="numeric" min={1} defaultValue={state.values?.quantity ?? 1} required />
        <Input label="Budget (GH₵)" id="budget" name="budget" inputMode="decimal" defaultValue={state.values?.budget} placeholder="e.g. 3k" hint="Optional" />
      </div>
      <div className={pair}>
        <Select label="Region" id="regionId" name="regionId" value={regionId} onChange={(e) => setRegionId(e.target.value)} required>
          <option value="">Choose a region</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </Select>
        <Select label="Town" id="townId" name="townId" key={regionId} defaultValue="">
          <option value="">{regionId ? "Any town" : "Pick a region first"}</option>
          {towns.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </Select>
      </div>
      <div className={pair}>
        <Select label="Condition" id="condition" name="condition" defaultValue="ANY">
          <option value="ANY">New or used</option>
          <option value="NEW">New</option>
          <option value="USED">Used</option>
        </Select>
        <Select label="Needed by" id="neededBy" name="neededBy" defaultValue="FLEXIBLE">
          <option value="ASAP">As soon as possible</option>
          <option value="THIS_WEEK">This week</option>
          <option value="THIS_MONTH">This month</option>
          <option value="FLEXIBLE">Flexible</option>
        </Select>
      </div>
      <Textarea label="More details" id="description" name="description" rows={3} defaultValue={state.values?.description} maxLength={2000} hint="Optional" />
      <div className="flex flex-col gap-1">
        <label htmlFor="photos" className="text-sm font-bold">
          Photos
        </label>
        <PhotoInput max={MAX_PHOTOS_REQUEST} />
        <p className="text-sm text-muted">Up to {MAX_PHOTOS_REQUEST} photos, 5MB each. Optional.</p>
      </div>
      <StickyAction>
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Posting…" : "Post request"}
        </Button>
      </StickyAction>
    </form>
  );
}
