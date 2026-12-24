"use server";

import { redirect } from "next/navigation";
import { ZodError } from "zod";
import type { ListingStatus } from "@prisma/client";
import { requireSeller, requireUser } from "@/lib/auth/guards";
import { openConversation } from "@/lib/chat/service";
import { MAX_PHOTOS_LISTING } from "@/lib/config";
import { prisma } from "@/lib/db";
import { readPhotos, savePhotos } from "@/lib/images/form";
import { createListing, getListingForEdit, setListingStatus, updateListing } from "@/lib/listings/service";
import { parseCedisToPesewas } from "@/lib/money";

export type ListingFormValues = {
  title: string;
  price: string;
  description: string;
  categoryId: string;
  condition: string;
  regionId: string;
  townId: string;
};
export type ListingFormState = { error?: string; values?: ListingFormValues };

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

const FIELD_MESSAGES: Record<string, string> = {
  title: "Give your listing a title (3 to 120 characters).",
  description: "The description is too long (4000 characters at most).",
  categoryId: "Pick a category.",
  pricePesewas: "That price isn't valid.",
  condition: "Say whether it's new or used.",
  regionId: "Pick a region.",
  townId: "That town isn't in the region you picked.",
  photoIds: "We couldn't use those photos.",
};

const readValues = (formData: FormData): ListingFormValues => ({
  title: str(formData.get("title")),
  price: str(formData.get("price")),
  description: str(formData.get("description")),
  categoryId: str(formData.get("categoryId")),
  condition: str(formData.get("condition")),
  regionId: str(formData.get("regionId")),
  townId: str(formData.get("townId")),
});

/** Cheap checks, run before any image is stored. Returns a message, or the listing fields ready for the service. */
async function checkValues(v: ListingFormValues) {
  if (v.title.length < 3 || v.title.length > 120) return FIELD_MESSAGES.title;
  if (v.description.length > 4000) return FIELD_MESSAGES.description;
  const pricePesewas = parseCedisToPesewas(v.price);
  if (pricePesewas === null || pricePesewas < 1) return "We couldn't read that price. Try something like 2500 or 2.5k.";
  if (!v.categoryId) return FIELD_MESSAGES.categoryId;
  if (!v.regionId) return FIELD_MESSAGES.regionId;
  if (v.condition !== "NEW" && v.condition !== "USED") return FIELD_MESSAGES.condition;
  if (v.townId && !(await prisma.town.findFirst({ where: { id: v.townId, regionId: v.regionId }, select: { id: true } }))) {
    return FIELD_MESSAGES.townId;
  }
  return { title: v.title, description: v.description, categoryId: v.categoryId, pricePesewas, condition: v.condition, regionId: v.regionId };
}

/** The message for a problem the seller can fix in the form; null for anything else. */
function formError(e: unknown): string | null {
  if (e instanceof ZodError) return FIELD_MESSAGES[String(e.issues[0]?.path[0] ?? "")] ?? "Please check the form and try again.";
  const code = e instanceof Error ? e.message : "";
  if (code === "invalid_category") return FIELD_MESSAGES.categoryId;
  if (code === "invalid_region") return FIELD_MESSAGES.regionId;
  if (code === "invalid_town") return FIELD_MESSAGES.townId;
  if (code === "invalid_photos") return FIELD_MESSAGES.photoIds;
  return null;
}

export async function createListingAction(_prev: ListingFormState, formData: FormData): Promise<ListingFormState> {
  const user = await requireSeller("/listings/new");
  const values = readValues(formData);
  const fields = await checkValues(values);
  if (typeof fields === "string") return { error: fields, values };
  const photos = await readPhotos(formData, "photos", MAX_PHOTOS_LISTING);
  if (!photos.ok) return { error: photos.error, values };

  try {
    const photoIds = await savePhotos(user.id, photos.photos);
    await createListing(user.id, { ...fields, townId: values.townId || undefined, photoIds });
  } catch (e) {
    const error = formError(e);
    if (!error) throw e;
    return { error, values };
  }
  redirect("/seller/listings");
}

/** Back to My listings when the listing isn't this seller's to change; rethrows anything unexpected. */
function toMyListings(e: unknown): never {
  const code = e instanceof Error ? e.message : "";
  if (code !== "forbidden" && code !== "not_found" && code !== "invalid_state") throw e;
  redirect(`/seller/listings?error=${code}`);
}

export async function updateListingAction(_prev: ListingFormState, formData: FormData): Promise<ListingFormState> {
  const listingId = str(formData.get("listingId"));
  const user = await requireSeller(`/listings/${encodeURIComponent(listingId)}/edit`);
  const current = await getListingForEdit(listingId, user.id).catch(toMyListings);
  const values = readValues(formData);
  const fields = await checkValues(values);
  if (typeof fields === "string") return { error: fields, values };

  // The form names the photos to drop, not the ones to keep, so a photo it didn't know about is never lost.
  const removed = new Set(formData.getAll("removePhotoIds"));
  const kept = current.photos.map((p) => p.id).filter((id) => !removed.has(id));
  const photos = await readPhotos(formData, "photos", MAX_PHOTOS_LISTING);
  if (!photos.ok) return { error: photos.error, values };
  const room = MAX_PHOTOS_LISTING - kept.length;
  if (photos.photos.length > room) {
    const fix = room > 0 ? `add ${room} at most or remove some` : "remove some to add more";
    return { error: `You can have up to ${MAX_PHOTOS_LISTING} photos. This listing keeps ${kept.length}, so ${fix}.`, values };
  }

  try {
    const added = await savePhotos(user.id, photos.photos);
    await updateListing(listingId, user.id, { ...fields, townId: values.townId || null, photoIds: [...kept, ...added] });
  } catch (e) {
    const error = formError(e);
    if (!error) return toMyListings(e);
    return { error, values };
  }
  redirect("/seller/listings?saved=1");
}

const STATUSES: ListingStatus[] = ["ACTIVE", "SOLD", "REMOVED"];

export async function setListingStatusAction(formData: FormData): Promise<void> {
  const user = await requireSeller("/seller/listings");
  const status = STATUSES.find((s) => s === formData.get("status"));
  if (!status) redirect("/seller/listings?error=invalid");
  try {
    await setListingStatus(str(formData.get("listingId")), user.id, status);
  } catch (e) {
    toMyListings(e);
  }
  redirect("/seller/listings");
}

/** Opens (or reuses) the buyer's chat about a listing. The seller is read from the listing, never from the form. */
export async function chatAboutListingAction(formData: FormData): Promise<void> {
  const listingId = str(formData.get("listingId"));
  const user = await requireUser(`/listings/${listingId}`);
  const listing = await prisma.listing.findUnique({ where: { id: listingId }, select: { sellerId: true, status: true } });
  if (!listing || listing.status === "REMOVED") redirect(`/listings/${encodeURIComponent(listingId)}?error=not_found`);
  let conversationId: string;
  try {
    conversationId = (await openConversation({ buyerId: user.id, sellerId: listing.sellerId, listingId })).id;
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    if (code !== "forbidden" && code !== "not_found") throw e;
    redirect(`/listings/${encodeURIComponent(listingId)}?error=${code}`);
  }
  redirect(`/inbox/${conversationId}`);
}
