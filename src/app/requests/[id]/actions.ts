"use server";

import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { requireUser } from "@/lib/auth/guards";
import { openConversation } from "@/lib/chat/service";
import { MAX_PHOTOS_OFFER } from "@/lib/config";
import { prisma } from "@/lib/db";
import { getEntitlements } from "@/lib/entitlements";
import { readPhotos, savePhotos } from "@/lib/images/form";
import { parseCedisToPesewas } from "@/lib/money";
import { createOffer, offersSentToday, OfferError, updateOffer } from "@/lib/offers/service";
import { offerErrorMessage } from "./offer-errors";
import { closeRequest, markFulfilled, renewRequest } from "@/lib/requests/service";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");
const KNOWN = new Set(["forbidden", "not_found", "invalid_state", "invalid_offer", "invalid"]);

/** Runs a service call; known domain errors become `?error=<code>` on the request page. */
async function run(requestId: string, fn: (userId: string) => Promise<unknown>): Promise<never> {
  const user = await requireUser(`/requests/${requestId}`);
  let error: string | null = null;
  try {
    await fn(user.id);
  } catch (e) {
    if (e instanceof ZodError) {
      // The only validated input here is the fulfilment price (over the maximum).
      error = "invalid_price";
    } else {
      const code = e instanceof Error ? e.message : "";
      if (!KNOWN.has(code)) throw e;
      error = code;
    }
  }
  redirect(error ? `/requests/${encodeURIComponent(requestId)}?error=${error}` : `/requests/${encodeURIComponent(requestId)}`);
}

export async function markFulfilledAction(formData: FormData): Promise<void> {
  const requestId = str(formData.get("requestId"));
  const offerId = str(formData.get("offerId")) || undefined;
  const priceText = str(formData.get("price"));
  const price = priceText ? parseCedisToPesewas(priceText) : undefined;
  if (price === null) redirect(`/requests/${encodeURIComponent(requestId)}?error=bad_price`);
  await run(requestId, (userId) => markFulfilled(requestId, userId, { offerId, pricePesewas: price }));
}

export async function renewRequestAction(formData: FormData): Promise<void> {
  const requestId = str(formData.get("requestId"));
  await run(requestId, (userId) => renewRequest(requestId, userId));
}

export async function closeRequestAction(formData: FormData): Promise<void> {
  const requestId = str(formData.get("requestId"));
  await run(requestId, (userId) => closeRequest(requestId, userId));
}

export async function chatWithSellerAction(formData: FormData): Promise<void> {
  const requestId = str(formData.get("requestId"));
  const sellerId = str(formData.get("sellerId"));
  const user = await requireUser(`/requests/${requestId}`);
  let conversationId: string | null = null;
  let error: string | null = null;
  try {
    conversationId = (await openConversation({ buyerId: user.id, sellerId, requestId })).id;
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    if (!KNOWN.has(code)) throw e;
    error = code;
  }
  redirect(conversationId ? `/inbox/${conversationId}` : `/requests/${encodeURIComponent(requestId)}?error=${error}`);
}

export type OfferFormState = { error?: string; values?: { price: string; note: string; availability: string } };

/** Creates an offer, or edits the seller's own when `offerId` is posted. Returns errors as state so typed values survive. */
export async function submitOfferAction(_prev: OfferFormState, formData: FormData): Promise<OfferFormState> {
  const requestId = str(formData.get("requestId"));
  const offerId = str(formData.get("offerId")) || undefined;
  const user = await requireUser(`/requests/${requestId}`);
  const values = { price: str(formData.get("price")), note: str(formData.get("note")), availability: str(formData.get("availability")) };
  const fail = (error: string): OfferFormState => ({ error, values });

  // Cheap checks first: nothing is written to disk until the rest of the form is valid.
  const pricePesewas = parseCedisToPesewas(values.price);
  if (pricePesewas === null || pricePesewas < 1) return fail("We couldn't read that price. Try something like 3000 or 3k.");
  if (!values.note || values.note.length > 1000) return fail("Add a short note for the buyer (1000 characters at most).");
  if (!values.availability || values.availability.length > 120) return fail("Say when you can supply it (120 characters at most).");
  const photos = await readPhotos(formData, "photos", MAX_PHOTOS_OFFER);
  if (!photos.ok) return fail(photos.error);

  if (!offerId && photos.photos.length > 0) {
    // Refuse known failures before storing images that would otherwise be orphaned.
    const [{ dailyOfferCap }, sent, existing] = await Promise.all([
      getEntitlements(user.id),
      offersSentToday(user.id),
      prisma.offer.findUnique({ where: { requestId_sellerId: { requestId, sellerId: user.id } }, select: { id: true } }),
    ]);
    if (existing) return fail(offerErrorMessage("duplicate_offer")!);
    if (dailyOfferCap !== null && sent >= dailyOfferCap) return fail(offerErrorMessage("daily_cap_reached")!);
  }

  try {
    let photoIds = photos.photos.length > 0 ? await savePhotos(user.id, photos.photos) : undefined;
    if (offerId) {
      // No new photos on an edit: keep the ones already attached.
      photoIds ??= (await prisma.offer.findUnique({ where: { id: offerId }, select: { photos: { select: { id: true } } } }))?.photos.map((p) => p.id);
      await updateOffer(offerId, user.id, { pricePesewas, note: values.note, availability: values.availability, photoIds });
    } else {
      await createOffer(user.id, requestId, { pricePesewas, note: values.note, availability: values.availability, photoIds });
    }
  } catch (e) {
    if (e instanceof OfferError) return fail(offerErrorMessage(e.code) ?? offerErrorMessage("invalid")!);
    const code = e instanceof Error ? e.message : "";
    if (code === "not_found") return fail(offerErrorMessage("not_found")!);
    if (code === "forbidden") return fail("You can't edit that offer.");
    throw e;
  }
  redirect(`/requests/${encodeURIComponent(requestId)}?offer=${offerId ? "updated" : "sent"}`);
}
