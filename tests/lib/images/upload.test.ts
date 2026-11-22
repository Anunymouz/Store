import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { LocalImageStore, resolveUploadPath } from "@/lib/images/local";
import { saveImage } from "@/lib/images/upload";
import { resetDb } from "../../helpers/db";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.from([4, 0, 0, 0]), Buffer.from("WEBPVP8 ")]);

describe("saveImage", () => {
  let dir: string;
  let store: LocalImageStore;
  let userId: string;
  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "needam-img-"));
    store = new LocalImageStore(dir);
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
    expect(img.bytes).toBe(PNG.length);
    expect(img.mime).toBe("image/png");
    expect(img.path).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(await readFile(path.join(dir, img.path))).toEqual(PNG);
    expect(store.url(img.path)).toBe(`/uploads/${img.path}`);
  });

  it("detects jpeg and webp", async () => {
    expect((await saveImage(userId, JPEG, "image/png", store)).mime).toBe("image/jpeg");
    const w = await saveImage(userId, WEBP, "image/png", store);
    expect(w.mime).toBe("image/webp");
    expect(w.path.endsWith(".webp")).toBe(true);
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
