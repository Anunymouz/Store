import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { IMAGE_EXTENSIONS, type ImageStore } from "./store";

/**
 * Resolves URL path segments against the uploads root. Returns null when the
 * result could escape the root or a segment looks suspicious.
 */
export function resolveUploadPath(root: string, segments: string[]): string | null {
  if (segments.length === 0) return null;
  for (const s of segments) {
    if (!s || s.includes("..") || s.includes("\0") || s.includes("/") || s.includes("\\")) return null;
  }
  const base = path.resolve(root);
  const full = path.resolve(base, ...segments);
  if (!full.startsWith(base + path.sep)) return null;
  return full;
}

export class LocalImageStore implements ImageStore {
  constructor(private readonly rootDir = "./uploads") {}

  async put(bytes: Buffer, mime: string): Promise<{ path: string }> {
    const ext = IMAGE_EXTENSIONS[mime];
    if (!ext) throw new Error("bad_image_type");
    const name = `${randomUUID()}.${ext}`;
    await mkdir(this.rootDir, { recursive: true });
    await writeFile(path.join(/*turbopackIgnore: true*/ this.rootDir, name), bytes, { flag: "wx" });
    return { path: name };
  }

  url(p: string): string {
    return `/uploads/${p}`;
  }
}
