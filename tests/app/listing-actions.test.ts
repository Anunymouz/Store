import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ currentUser: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  unauthorized: () => {
    throw new Error("UNAUTHORIZED");
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

import { updateListingAction } from "@/app/listings/actions";
import { currentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { resetDb } from "../helpers/db";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const SAVED = "REDIRECT:/seller/listings?saved=1";
let sellerId: string, listingId: string, photoIds: string[], fields: Record<string, string>;

async function signInAs(id: string) {
  vi.mocked(currentUser).mockResolvedValue(await prisma.user.findUniqueOrThrow({ where: { id } }));
}

beforeEach(async () => {
  await resetDb();
  sellerId = (await prisma.user.create({ data: { phone: "+233244000002", name: "Ama", roles: ["SELLER"], primaryRole: "SELLER" } })).id;
  const category = await prisma.category.findFirstOrThrow({ where: { slug: "furniture" } });
  const region = await prisma.region.findFirstOrThrow({ where: { name: "Ashanti" } });
  photoIds = [];
  for (let i = 0; i < 5; i++) {
    photoIds.push((await prisma.image.create({ data: { ownerId: sellerId, path: `${i}.png`, mime: "image/png", bytes: 1 } })).id);
  }
  listingId = (
    await prisma.listing.create({
      data: {
        sellerId, title: "Grey sofa", description: "Soft", categoryId: category.id, pricePesewas: 250000, condition: "USED",
        regionId: region.id, photos: { connect: photoIds.map((id) => ({ id })) },
      },
    })
  ).id;
  fields = { listingId, title: "Grey sofa", description: "Soft", categoryId: category.id, price: "2,500", condition: "USED", regionId: region.id, townId: "" };
  await signInAs(sellerId);
});

function form(over: Record<string, string> = {}, opts: { remove?: string[]; add?: number } = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ ...fields, ...over })) fd.set(k, v);
  for (const id of opts.remove ?? []) fd.append("removePhotoIds", id);
  for (let i = 0; i < (opts.add ?? 0); i++) fd.append("photos", new File([PNG], `n${i}.png`, { type: "image/png" }));
  return fd;
}
const photosNow = async () =>
  (await prisma.listing.findUniqueOrThrow({ where: { id: listingId }, select: { photos: { select: { id: true } } } })).photos.map((p) => p.id);

describe("updateListingAction", () => {
  it("saves the new values and keeps every photo when none is removed", async () => {
    await expect(updateListingAction({}, form({ title: "Blue sofa", price: "2.7k", condition: "NEW" }))).rejects.toThrow(SAVED);
    expect(await prisma.listing.findUniqueOrThrow({ where: { id: listingId } })).toMatchObject({ title: "Blue sofa", pricePesewas: 270000, condition: "NEW" });
    expect((await photosNow()).sort()).toEqual([...photoIds].sort());
  });

  it("clears the town when none is chosen", async () => {
    const town = await prisma.town.findFirstOrThrow({ where: { regionId: fields.regionId } });
    await prisma.listing.update({ where: { id: listingId }, data: { townId: town.id } });
    await expect(updateListingAction({}, form())).rejects.toThrow(SAVED);
    expect((await prisma.listing.findUniqueOrThrow({ where: { id: listingId } })).townId).toBeNull();
  });

  it("removes the chosen photos and adds the new ones", async () => {
    await expect(updateListingAction({}, form({}, { remove: photoIds.slice(0, 2), add: 1 }))).rejects.toThrow(SAVED);
    const now = await photosNow();
    expect(now).toHaveLength(4);
    expect(now).toEqual(expect.arrayContaining(photoIds.slice(2)));
    expect(now).not.toContain(photoIds[0]);
  });

  it("counts the kept photos towards the limit and saves no image when over it", async () => {
    const before = await prisma.image.count();
    const res = await updateListingAction({}, form({}, { add: 2 }));
    expect(res.error).toBe("You can have up to 6 photos. This listing keeps 5, so add 1 at most or remove some.");
    expect(await prisma.image.count()).toBe(before);
  });

  it("hands back everything the seller typed when a field is wrong", async () => {
    const res = await updateListingAction({}, form({ title: "Blue sofa", price: "lots", condition: "NEW" }));
    expect(res.error).toMatch(/couldn't read that price/);
    expect(res.values).toEqual({
      title: "Blue sofa", price: "lots", description: "Soft", condition: "NEW", categoryId: fields.categoryId, regionId: fields.regionId, townId: "",
    });
    expect((await prisma.listing.findUniqueOrThrow({ where: { id: listingId } })).title).toBe("Grey sofa");
  });

  it("refuses another seller's listing before storing any upload", async () => {
    const other = await prisma.user.create({ data: { phone: "+233244000003", roles: ["SELLER"], primaryRole: "SELLER" } });
    await signInAs(other.id);
    const before = await prisma.image.count();
    await expect(updateListingAction({}, form({ title: "Hacked title" }, { add: 1 }))).rejects.toThrow("REDIRECT:/seller/listings?error=forbidden");
    expect(await prisma.image.count()).toBe(before);
    expect((await prisma.listing.findUniqueOrThrow({ where: { id: listingId } })).title).toBe("Grey sofa");
  });

  it("refuses a removed listing", async () => {
    await prisma.listing.update({ where: { id: listingId }, data: { status: "REMOVED" } });
    await expect(updateListingAction({}, form())).rejects.toThrow("REDIRECT:/seller/listings?error=invalid_state");
  });

  it("sends a signed-out visitor to sign in on the edit page", async () => {
    vi.mocked(currentUser).mockResolvedValue(null);
    await expect(updateListingAction({}, form())).rejects.toThrow(`REDIRECT:/listings/${listingId}/edit?auth=signin`);
  });
});
