"use server";

import { redirect } from "next/navigation";
import { ZodError } from "zod";
import type { ListingStatus } from "@prisma/client";
import { requireSeller, requireUser } from "@/lib/auth/guards";
import { openConversation } from "@/lib/chat/service";
import { MAX_PHOTOS_LISTING } from "@/lib/config";
import { prisma } from "@/lib/db";
import { readPhotos, savePhotos } from "@/lib/images/form";
import { createListing, setListingStatus } from "@/lib/listings/service";
import { parseCedisToPesewas } from "@/lib/money";

export type ListingFormState = {
  error?: string;
  values?: { title: string; price: string; description: string };
};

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

export async function createListingAction(_prev: ListingFormState, formData: FormData): Promise<ListingFormState> {
  const user = await requireSeller("/listings/new");
  const values = { title: str(formData.get("title")), price: str(formData.get("price")), description: str(formData.get("description")) };
  const fail = (error: string): ListingFormState => ({ error, values });

  // Cheap checks first: images are written only once the rest of the form is valid.
  if (values.title.length < 3 || values.title.length > 120) return fail(FIELD_MESSAGES.title);
  if (values.description.length > 4000) return fail(FIELD_MESSAGES.description);
  const pricePesewas = parseCedisToPesewas(values.price);
  if (pricePesewas === null || pricePesewas < 1) return fail("We couldn't read that price. Try something like 2500 or 2.5k.");
  const categoryId = str(formData.get("categoryId"));
  const regionId = str(formData.get("regionId"));
  const townId = str(formData.get("townId")) || undefined;
  const condition = str(formData.get("condition"));
  if (!categoryId) return fail(FIELD_MESSAGES.categoryId);
  if (!regionId) return fail(FIELD_MESSAGES.regionId);
  if (condition !== "NEW" && condition !== "USED") return fail(FIELD_MESSAGES.condition);
  if (townId && !(await prisma.town.findFirst({ where: { id: townId, regionId }, select: { id: true } }))) {
    return fail(FIELD_MESSAGES.townId);
  }
  const photos = await readPhotos(formData, "photos", MAX_PHOTOS_LISTING);
  if (!photos.ok) return fail(photos.error);

  try {
    const photoIds = await savePhotos(user.id, photos.photos);
    await createListing(user.id, { title: values.title, description: values.description, categoryId, pricePesewas, condition, regionId, townId, photoIds });
  } catch (e) {
    if (e instanceof ZodError) return fail(FIELD_MESSAGES[String(e.issues[0]?.path[0] ?? "")] ?? "Please check the form and try again.");
    const code = e instanceof Error ? e.message : "";
    if (code === "invalid_category") return fail(FIELD_MESSAGES.categoryId);
    if (code === "invalid_region") return fail(FIELD_MESSAGES.regionId);
    if (code === "invalid_town") return fail(FIELD_MESSAGES.townId);
    if (code === "invalid_photos") return fail(FIELD_MESSAGES.photoIds);
    throw e;
  }
  redirect("/seller/listings");
}

const STATUSES: ListingStatus[] = ["ACTIVE", "SOLD", "REMOVED"];

export async function setListingStatusAction(formData: FormData): Promise<void> {
  const user = await requireSeller("/seller/listings");
  const status = STATUSES.find((s) => s === formData.get("status"));
  if (!status) redirect("/seller/listings?error=invalid");
  try {
    await setListingStatus(str(formData.get("listingId")), user.id, status);
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    if (code !== "forbidden" && code !== "not_found" && code !== "invalid_state") throw e;
    redirect(`/seller/listings?error=${code}`);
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
