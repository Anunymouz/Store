import { MAX_IMAGE_BYTES } from "@/lib/config";
import { saveImage, detectMime } from "./upload";

export type ReadPhotos = { ok: true; photos: Buffer[] } | { ok: false; error: string };

/**
 * Reads and validates the uploaded files for `field` WITHOUT saving anything, so a form that is
 * otherwise invalid never leaves orphan images behind. Pair with savePhotos once everything else passes.
 */
export async function readPhotos(formData: FormData, field: string, max: number): Promise<ReadPhotos> {
  const files = formData.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > max) return { ok: false, error: `You can add up to ${max} photos.` };
  const photos: Buffer[] = [];
  for (const file of files) {
    if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: `${file.name} is too large. Photos can be up to 5MB.` };
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!detectMime(bytes)) return { ok: false, error: `${file.name} isn't a JPG, PNG or WebP photo.` };
    photos.push(bytes);
  }
  return { ok: true, photos };
}

/** Saves photos validated by readPhotos; returns the new image ids in order. */
export async function savePhotos(ownerId: string, photos: Buffer[]): Promise<string[]> {
  const ids: string[] = [];
  for (const bytes of photos) ids.push((await saveImage(ownerId, bytes, "")).id);
  return ids;
}
