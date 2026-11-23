"use client";

import { useActionState, useState } from "react";
import { PhotoInput } from "@/components/PhotoInput";
import { StickyAction } from "@/components/StickyAction";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { MAX_PHOTOS_LISTING } from "@/lib/config";
import { createListingAction, type ListingFormState } from "../actions";

type Option = { id: string; name: string };
type Region = Option & { towns: Option[] };

/** Two fields side by side from tablet up; stacked on the phone so the form stays one column. */
const pair = "grid gap-5 sm:grid-cols-2 sm:gap-4";

export function ListingForm({ categories, regions }: { categories: Option[]; regions: Region[] }) {
  const [state, formAction, pending] = useActionState<ListingFormState, FormData>(createListingAction, {});
  const [regionId, setRegionId] = useState("");
  const towns = regions.find((r) => r.id === regionId)?.towns ?? [];
  return (
    <form action={formAction} className="flex flex-col gap-5">
      {state.error ? <Notice tone="alert">{state.error}</Notice> : null}
      <Input label="Title" id="title" name="title" defaultValue={state.values?.title} placeholder="e.g. Grey 3-seater sofa" required minLength={3} maxLength={120} />
      <Select label="Category" id="categoryId" name="categoryId" defaultValue="" required>
        <option value="">Choose a category</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <div className={pair}>
        <Input label="Price (GH₵)" id="price" name="price" inputMode="decimal" defaultValue={state.values?.price} placeholder="e.g. 2500" required />
        <Select label="Condition" id="condition" name="condition" defaultValue="NEW">
          <option value="NEW">New</option>
          <option value="USED">Used</option>
        </Select>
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
      <Textarea label="Description" id="description" name="description" rows={4} defaultValue={state.values?.description} maxLength={4000} hint="Optional" />
      <div className="flex flex-col gap-1">
        <label htmlFor="photos" className="text-sm font-bold">
          Photos
        </label>
        <PhotoInput max={MAX_PHOTOS_LISTING} />
        <p className="text-sm text-muted">Up to {MAX_PHOTOS_LISTING} photos, 5MB each. The first one is the cover. Optional.</p>
      </div>
      <StickyAction>
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Posting…" : "Post listing"}
        </Button>
      </StickyAction>
    </form>
  );
}
