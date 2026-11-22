import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { LocalImageStore, resolveUploadPath } from "@/lib/images/local";
import { saveImage } from "@/lib/images/upload";
import { resetDb } from "../../helpers/db";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const raw = { create: { width: 8, height: 8, channels: 3 as const, background: "#0B7A6F" } };
let JPEG: Buffer;
let WEBP: Buffer;
let JPEG_GPS: Buffer;

describe("saveImage", () => {
  let dir: string;
  let store: LocalImageStore;
  let userId: string;
  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "needam-img-"));
    store = new LocalImageStore(dir);
    JPEG = await sharp(raw).jpeg().toBuffer();
    WEBP = await sharp(raw).webp().toBuffer();
    JPEG_GPS = await sharp(raw)
      .withMetadata({
        exif: { IFD0: { Make: "Phone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "5/1 36/1 0/1", GPSLongitudeRef: "W", GPSLongitude: "0/1 11/1 0/1" } },
      })
      .jpeg()
      .toBuffer();
  });
  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });
  beforeEach(async () => {
    await resetDb();
    userId = (await prisma.user.create({ data: { phone: "+233244123456" } })).id;
  });

  it("saves a valid PNG and records its size", async () => {
    const img = await saveImage(userId, PNG, "image/png", store);
    const stored = await readFile(path.join(dir, img.path));
    expect(img.bytes).toBe(stored.length);
    expect(img.mime).toBe("image/png");
    expect(img.path).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect((await sharp(stored).metadata()).format).toBe("png");
    expect(store.url(img.path)).toBe(`/uploads/${img.path}`);
  });

  it("detects jpeg and webp", async () => {
    expect((await saveImage(userId, JPEG, "image/png", store)).mime).toBe("image/jpeg");
    const w = await saveImage(userId, WEBP, "image/png", store);
    expect(w.mime).toBe("image/webp");
    expect(w.path.endsWith(".webp")).toBe(true);
  });

  it("strips EXIF/GPS from stored JPEGs and keeps the stored size accurate", async () => {
    expect((await sharp(JPEG_GPS).metadata()).exif).toBeDefined(); // the fixture really carries EXIF
    const img = await saveImage(userId, JPEG_GPS, "image/jpeg", store);
    const stored = await readFile(path.join(dir, img.path));
    const meta = await sharp(stored).metadata();
    expect(meta.exif).toBeUndefined();
    expect(stored.includes(Buffer.from("Exif"))).toBe(false);
    expect(meta.format).toBe("jpeg");
    expect(img.bytes).toBe(stored.length);
    expect(img.mime).toBe("image/jpeg");
  });

  it("rejects bytes with image magic that cannot be decoded", async () => {
    const fake = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
    await expect(saveImage(userId, fake, "image/jpeg", store)).rejects.toThrow("bad_image_type");
  });

  it("rejects text/plain", async () => {
    await expect(saveImage(userId, Buffer.from("hello world"), "text/plain", store)).rejects.toThrow("bad_image_type");
  });

  it("rejects non-image bytes claiming image/png", async () => {
    await expect(saveImage(userId, Buffer.from("<script>alert(1)</script>"), "image/png", store)).rejects.toThrow(
      "bad_image_type",
    );
  });

  it("stores the detected mime when the claim is wrong", async () => {
    const img = await saveImage(userId, PNG, "image/jpeg", store);
    expect(img.mime).toBe("image/png");
  });

  it("rejects files over 5 MB", async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(6 * 1024 * 1024)]);
    await expect(saveImage(userId, big, "image/png", store)).rejects.toThrow("image_too_large");
  });
});

describe("resolveUploadPath", () => {
  const root = path.resolve("/srv/uploads");
  it("resolves a plain file", () => {
    expect(resolveUploadPath(root, ["a.png"])).toBe(path.join(root, "a.png"));
  });
  it("blocks traversal and odd segments", () => {
    expect(resolveUploadPath(root, ["..", "etc", "passwd"])).toBeNull();
    expect(resolveUploadPath(root, ["a", "..", "..", "x"])).toBeNull();
    expect(resolveUploadPath(root, ["..%2Fx"])).toBeNull();
    expect(resolveUploadPath(root, ["/etc/passwd"])).toBeNull();
    expect(resolveUploadPath(root, ["a\\..\\b"])).toBeNull();
    expect(resolveUploadPath(root, ["a\0.png"])).toBeNull();
    expect(resolveUploadPath(root, [])).toBeNull();
  });
});
