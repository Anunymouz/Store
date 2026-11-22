"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { Select } from "@/components/Select";
import { createRequestAction, type RequestFormState } from "./actions";
import { MAX_PHOTOS_REQUEST } from "@/lib/config";
import { PhotoInput } from "@/components/PhotoInput";

type Option = { id: string; name: string };
type Region = Option & { towns: Option[] };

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
  const toggle = (value: string, label: string) => (
    <label className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border border-teal/40 bg-white has-[:checked]:bg-teal has-[:checked]:text-white">
      <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="sr-only" />
      {label}
    </label>
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error ? (
        <p role="alert" className="rounded-lg bg-white p-3 font-bold text-ink ring-2 ring-amber">
          {state.error}
        </p>
      ) : null}
      <Field
        label="What do you need?"
        id="title"
        name="title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="e.g. 3 seater sofa"
        required
        minLength={3}
        maxLength={120}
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
        <legend className="mb-1 font-bold">Buying</legend>
        <div className="flex gap-2">
          {toggle("RETAIL", "Retail")}
          {toggle("WHOLESALE", "Wholesale")}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantity" id="quantity" name="quantity" type="number" inputMode="numeric" min={1} defaultValue={state.values?.quantity ?? 1} required />
        <Field label="Budget (GH₵)" id="budget" name="budget" inputMode="decimal" defaultValue={state.values?.budget} placeholder="e.g. 3k" hint="Optional" />
      </div>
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
      <div className="grid grid-cols-2 gap-3">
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
      <div className="flex flex-col gap-1">
        <label htmlFor="description" className="font-bold">
          More details
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={state.values?.description}
          maxLength={2000}
          className="rounded-lg border border-teal/40 bg-white px-3 py-2 text-ink"
        />
        <p className="text-sm text-muted">Optional</p>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="photos" className="font-bold">
          Photos
        </label>
        <PhotoInput max={MAX_PHOTOS_REQUEST} />
        <p className="text-sm text-muted">Up to {MAX_PHOTOS_REQUEST} photos, 5MB each. Optional.</p>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Posting…" : "Post request"}
      </Button>
    </form>
  );
}
