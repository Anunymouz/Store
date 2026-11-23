"use client";

import { useActionState } from "react";
import { PhotoInput } from "@/components/PhotoInput";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { Textarea } from "@/components/ui/Textarea";
import { MAX_PHOTOS_OFFER } from "@/lib/config";
import { submitOfferAction, type OfferFormState } from "./actions";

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
    <form action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="requestId" value={requestId} />
      {existing ? <input type="hidden" name="offerId" value={existing.id} /> : null}
      {state.error ? <Notice tone="alert">{state.error}</Notice> : null}
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
        <Input label="Your price (GH₵)" id="price" name="price" inputMode="decimal" defaultValue={v?.price} placeholder="e.g. 2800" required />
        <Input label="Availability" id="availability" name="availability" defaultValue={v?.availability} placeholder="e.g. In stock, can deliver this week" maxLength={120} required />
      </div>
      <Textarea label="Note to the buyer" id="note" name="note" rows={3} defaultValue={v?.note} maxLength={1000} required />
      <div className="flex flex-col gap-1">
        <label htmlFor="photos" className="text-sm font-bold">
          Photos
        </label>
        <PhotoInput max={MAX_PHOTOS_OFFER} />
        <p className="text-sm text-muted">
          Up to {MAX_PHOTOS_OFFER} photos, 5MB each. Optional.{existing ? " Adding photos replaces the current ones." : ""}
        </p>
      </div>
      <Button type="submit" disabled={pending} className="w-full sm:w-auto sm:self-start">
        {pending ? "Saving…" : existing ? "Update offer" : "Send offer"}
      </Button>
    </form>
  );
}
