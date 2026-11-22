"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { openConversation } from "@/lib/chat/service";
import { parseCedisToPesewas } from "@/lib/money";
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
    const code = e instanceof Error ? e.message : "";
    if (!KNOWN.has(code)) throw e;
    error = code;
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
