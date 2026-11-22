import type { Image } from "@prisma/client";
import { MAX_IMAGE_BYTES } from "@/lib/config";
import { prisma } from "@/lib/db";
import { LocalImageStore } from "./local";
import type { ImageStore } from "./store";

export function detectMime(b: Buffer): string | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (b.length >= 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP")
    return "image/webp";
  return null;
}

/** Validates by magic bytes (the claimed mime is ignored), stores, and records an Image. */
export async function saveImage(
  ownerId: string,
  bytes: Buffer,
  _claimedMime: string,
  store: ImageStore = new LocalImageStore(),
): Promise<Image> {
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error("image_too_large");
  const mime = detectMime(bytes);
  if (!mime) throw new Error("bad_image_type");
  const { path } = await store.put(bytes, mime);
  return prisma.image.create({ data: { ownerId, path, mime, bytes: bytes.length } });
}
