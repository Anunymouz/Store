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
import { createListingAction, updateListingAction, type ListingFormState, type ListingFormValues } from "../actions";
import { CurrentPhotos } from "./current-photos";

type Option = { id: string; name: string };
type Region = Option & { towns: Option[] };
type Existing = { id: string; values: ListingFormValues; photos: { id: string; url: string }[] };

/** Two fields side by side from tablet up; stacked on the phone so the form stays one column. */
const pair = "grid gap-5 sm:grid-cols-2 sm:gap-4";

/** Posts a new listing, or edits `existing` when given. */
export function ListingForm({ categories, regions, existing }: { categories: Option[]; regions: Region[]; existing?: Existing }) {
  const [state, formAction, pending] = useActionState<ListingFormState, FormData>(existing ? updateListingAction : createListingAction, {});
  const v = state.values ?? existing?.values;
  const [regionId, setRegionId] = useState(v?.regionId ?? "");
  const [removed, setRemoved] = useState<string[]>([]);
  const room = MAX_PHOTOS_LISTING - ((existing?.photos.length ?? 0) - removed.length);
  const towns = regions.find((r) => r.id === regionId)?.towns ?? [];
  return (
    <form action={formAction} className="flex flex-col gap-5">
      {existing ? <input type="hidden" name="listingId" value={existing.id} /> : null}
      {state.error ? <Notice tone="alert">{state.error}</Notice> : null}
      <Input label="Title" id="title" name="title" defaultValue={v?.title} placeholder="e.g. Grey 3-seater sofa" required minLength={3} maxLength={120} />
      {/* React resets the form after an action. A select only takes a new defaultValue when it mounts, hence the keys. */}
      <Select label="Category" id="categoryId" name="categoryId" key={v?.categoryId} defaultValue={v?.categoryId ?? ""} required>
        <option value="">Choose a category</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <div className={pair}>
        <Input label="Price (GH₵)" id="price" name="price" inputMode="decimal" defaultValue={v?.price} placeholder="e.g. 2500" required />
        <Select label="Condition" id="condition" name="condition" key={v?.condition} defaultValue={v?.condition ?? "NEW"}>
          <option value="NEW">New</option>
          <option value="USED">Used</option>
        </Select>
      </div>
      <div className={pair}>
        <Select label="Region" id="regionId" name="regionId" key={v?.regionId} defaultValue={regionId} onChange={(e) => setRegionId(e.target.value)} required>
          <option value="">Choose a region</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </Select>
        <Select label="Town" id="townId" name="townId" key={`${regionId}:${v?.townId}`} defaultValue={regionId === v?.regionId ? v.townId : ""}>
          <option value="">{regionId ? "Any town" : "Pick a region first"}</option>
          {towns.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </Select>
      </div>
      <Textarea label="Description" id="description" name="description" rows={4} defaultValue={v?.description} maxLength={4000} hint="Optional" />
      {existing?.photos.length ? <CurrentPhotos photos={existing.photos} removed={removed} onChange={setRemoved} /> : null}
      <div className="flex flex-col gap-1">
        <label htmlFor="photos" className="text-sm font-bold">
          {existing ? "Add photos" : "Photos"}
        </label>
        <PhotoInput max={room} disabled={room === 0} />
        <p className="text-sm text-muted">
          {room === 0
            ? `That's all ${MAX_PHOTOS_LISTING} photos. Remove one to add another.`
            : existing
              ? `Room for ${room} more, 5MB each. New photos go after the current ones.`
              : `Up to ${MAX_PHOTOS_LISTING} photos, 5MB each. The first one is the cover. Optional.`}
        </p>
      </div>
      <StickyAction>
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {existing ? (pending ? "Saving…" : "Save changes") : pending ? "Posting…" : "Post listing"}
        </Button>
      </StickyAction>
    </form>
  );
}
