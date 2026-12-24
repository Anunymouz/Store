"use server";

import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { MAX_PHOTOS_REQUEST } from "@/lib/config";
import { saveImage } from "@/lib/images/upload";
import { parseCedisToPesewas } from "@/lib/money";
import { createRequest } from "@/lib/requests/service";

export type RequestFormState = { error?: string; values?: { budget: string; quantity: string; description: string } };

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

const FIELD_MESSAGES: Record<string, string> = {
  title: "Please describe what you need (3 to 120 characters).",
  description: "The details are too long (2000 characters at most).",
  categoryId: "Pick a category.",
  regionId: "Pick a region.",
  townId: "That town isn't in the region you picked.",
  quantity: "Quantity must be a whole number, 1 or more.",
  budgetMaxPesewas: "That budget is too large.",
  budgetMinPesewas: "That budget isn't valid.",
  photoIds: "We couldn't use those photos.",
};

export async function createRequestAction(_prev: RequestFormState, formData: FormData): Promise<RequestFormState> {
  const user = await requireRole("BUYER", "/requests/new"); // posting needs a role (spec §8)
  const values = { budget: str(formData.get("budget")), quantity: str(formData.get("quantity")), description: str(formData.get("description")) };
  const fail = (error: string): RequestFormState => ({ error, values });

  const budgetText = str(formData.get("budget"));
  let budgetMaxPesewas: number | undefined;
  if (budgetText) {
    const parsed = parseCedisToPesewas(budgetText);
    if (parsed === null) return fail("We couldn't read that budget. Try something like 3000 or 3k.");
    budgetMaxPesewas = parsed;
  }

  const files = formData.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_PHOTOS_REQUEST) return fail(`You can add up to ${MAX_PHOTOS_REQUEST} photos.`);

  const photoIds: string[] = [];
  for (const file of files) {
    try {
      const image = await saveImage(user.id, Buffer.from(await file.arrayBuffer()), file.type);
      photoIds.push(image.id);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      if (code === "image_too_large") return fail(`${file.name} is too large. Photos can be up to 5MB.`);
      if (code === "bad_image_type") return fail(`${file.name} isn't a JPG, PNG or WebP photo.`);
      throw e;
    }
  }

  let id: string;
  try {
    const request = await createRequest(
      user.id,
      {
        title: str(formData.get("title")),
        description: str(formData.get("description")) || undefined,
        categoryId: str(formData.get("categoryId")),
        kind: str(formData.get("kind")),
        quantity: Number(str(formData.get("quantity")) || "1"),
        budgetMaxPesewas,
        regionId: str(formData.get("regionId")),
        townId: str(formData.get("townId")) || undefined,
        condition: str(formData.get("condition")) || undefined,
        neededBy: str(formData.get("neededBy")) || undefined,
        photoIds,
      },
      new Date(),
      {},
      { userAgent: "server" }, // authenticated event: real users with odd UAs (e.g. "CUBOT") must still count
    );
    id = request.id;
  } catch (e) {
    if (e instanceof ZodError) {
      const key = String(e.issues[0]?.path[0] ?? "");
      return fail(FIELD_MESSAGES[key] ?? "Please check the form and try again.");
    }
    throw e;
  }
  redirect(`/requests/${id}?posted=1`);
}
