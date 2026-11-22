"use client";

import { useActionState } from "react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { submitOfferAction, type OfferFormState } from "./actions";
import { MAX_PHOTOS_OFFER } from "@/lib/config";
import { PhotoInput } from "@/components/PhotoInput";

/** Seller-side form: sends a new offer, or edits `existing` when given. */
export function OfferForm({
  requestId,
  existing,
}: {
  requestId: string;
  existing?: { id: string; price: string; note: string; availability: string };
}) {
  const [state, formAction, pending] = useActionState<OfferFormState, FormData>(submitOfferAction, {});
  const v = state.values ?? existing;
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="requestId" value={requestId} />
      {existing ? <input type="hidden" name="offerId" value={existing.id} /> : null}
      {state.error ? (
        <p role="alert" className="rounded-lg bg-white p-3 font-bold text-ink ring-2 ring-amber">
          {state.error}
        </p>
      ) : null}
      <Field label="Your price (GH₵)" id="price" name="price" inputMode="decimal" defaultValue={v?.price} placeholder="e.g. 2800" required />
      <div className="flex flex-col gap-1">
        <label htmlFor="note" className="font-bold">
          Note to the buyer
        </label>
        <textarea
          id="note"
          name="note"
          rows={3}
          defaultValue={v?.note}
          maxLength={1000}
          required
          className="rounded-lg border border-teal/40 bg-white px-3 py-2 text-ink"
        />
      </div>
      <Field label="Availability" id="availability" name="availability" defaultValue={v?.availability} placeholder="e.g. In stock, can deliver this week" maxLength={120} required />
      <div className="flex flex-col gap-1">
        <label htmlFor="photos" className="font-bold">
          Photos
        </label>
        <PhotoInput max={MAX_PHOTOS_OFFER} />
        <p className="text-sm text-muted">
          Up to {MAX_PHOTOS_OFFER} photos, 5MB each. Optional.{existing ? " Adding photos replaces the current ones." : ""}
        </p>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : existing ? "Update offer" : "Send offer"}
      </Button>
    </form>
  );
}
