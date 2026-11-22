"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { Select } from "@/components/Select";
import { createListingAction, type ListingFormState } from "../actions";
import { MAX_PHOTOS_LISTING } from "@/lib/config";
import { PhotoInput } from "@/components/PhotoInput";

type Option = { id: string; name: string };
type Region = Option & { towns: Option[] };

export function ListingForm({ categories, regions }: { categories: Option[]; regions: Region[] }) {
  const [state, formAction, pending] = useActionState<ListingFormState, FormData>(createListingAction, {});
  const [regionId, setRegionId] = useState("");
  const towns = regions.find((r) => r.id === regionId)?.towns ?? [];
  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error ? (
        <p role="alert" className="rounded-lg bg-white p-3 font-bold text-ink ring-2 ring-amber">
          {state.error}
        </p>
      ) : null}
      <Field label="Title" id="title" name="title" defaultValue={state.values?.title} placeholder="e.g. Grey 3-seater sofa" required minLength={3} maxLength={120} />
      <Select label="Category" id="categoryId" name="categoryId" defaultValue="" required>
        <option value="">Choose a category</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Price (GH₵)" id="price" name="price" inputMode="decimal" defaultValue={state.values?.price} placeholder="e.g. 2500" required />
        <Select label="Condition" id="condition" name="condition" defaultValue="NEW">
          <option value="NEW">New</option>
          <option value="USED">Used</option>
        </Select>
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
      <div className="flex flex-col gap-1">
        <label htmlFor="description" className="font-bold">
          Description
        </label>
        <textarea id="description" name="description" rows={4} defaultValue={state.values?.description} maxLength={4000} className="rounded-lg border border-teal/40 bg-white px-3 py-2 text-ink" />
        <p className="text-sm text-muted">Optional</p>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="photos" className="font-bold">
          Photos
        </label>
        <PhotoInput max={MAX_PHOTOS_LISTING} />
        <p className="text-sm text-muted">Up to {MAX_PHOTOS_LISTING} photos, 5MB each. The first one is the cover. Optional.</p>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Posting…" : "Post listing"}
      </Button>
    </form>
  );
}
