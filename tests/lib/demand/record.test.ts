import { beforeEach, describe, expect, it } from "vitest";
import { isLikelyBot, normalizeQuery, recordDemandEvent } from "@/lib/demand/record";
import { prisma } from "@/lib/db";
import { resetDb } from "../../helpers/db";

const T0 = new Date("2026-01-01T10:00:00Z");
const hr = (n: number) => new Date(T0.getTime() + n * 3_600_000);

describe("normalizeQuery", () => {
  it("lowercases, strips punctuation, collapses whitespace", () => {
    expect(normalizeQuery("  HP  Laptop!! ")).toBe("hp laptop");
  });
  it("keeps unicode letters and digits, strips symbols like the cedi sign", () => {
    expect(normalizeQuery("Café GH₵ 500")).toBe("café gh 500");
  });
});

describe("isLikelyBot", () => {
  it("flags empty and bot user agents", () => {
    expect(isLikelyBot(null)).toBe(true);
    expect(isLikelyBot("")).toBe(true);
    expect(isLikelyBot("Googlebot/2.1")).toBe(true);
    expect(isLikelyBot("WhatsApp/2.23")).toBe(true);
    expect(isLikelyBot("Mozilla/5.0 (iPhone)")).toBe(false);
    expect(isLikelyBot("Mozilla/5.0 (Linux; Android 10; CUBOT_X30)")).toBe(false);
  });
});

describe("recordDemandEvent", () => {
  const UA = "Mozilla/5.0";
  beforeEach(resetDb);

  const search = (over: Record<string, unknown> = {}) => ({
    type: "SEARCH" as const,
    actorKey: "a1",
    userAgent: UA,
    query: "HP Laptop",
    ...over,
  });

  it("dedupes the same search within the window and stores one row", async () => {
    expect(await recordDemandEvent(search(), T0)).toEqual({ recorded: true });
    expect(await recordDemandEvent(search({ query: "hp  laptop!" }), hr(1))).toEqual({ recorded: false });
    expect(await prisma.demandEvent.count()).toBe(1);
    const row = await prisma.demandEvent.findFirstOrThrow();
    expect(row.normalizedQuery).toBe("hp laptop");
    expect(row.createdAt).toEqual(T0);
  });

  it("records again at 25h, and at exactly 24h, but not at 23h59m", async () => {
    await recordDemandEvent(search(), T0);
    expect(await recordDemandEvent(search(), new Date(hr(24).getTime() - 60_000))).toEqual({ recorded: false });
    expect(await recordDemandEvent(search(), hr(24))).toEqual({ recorded: true });
    expect(await recordDemandEvent(search(), hr(49))).toEqual({ recorded: true });
    expect(await prisma.demandEvent.count()).toBe(3);
  });

  it("records a different actor, category or region", async () => {
    await recordDemandEvent(search(), T0);
    expect((await recordDemandEvent(search({ actorKey: "a2" }), hr(1))).recorded).toBe(true);
    const cat = await prisma.category.findFirstOrThrow();
    const region = await prisma.region.findFirstOrThrow();
    expect((await recordDemandEvent(search({ categoryId: cat.id }), hr(1))).recorded).toBe(true);
    expect((await recordDemandEvent(search({ regionId: region.id }), hr(1))).recorded).toBe(true);
    expect((await recordDemandEvent(search({ categoryId: cat.id }), hr(2))).recorded).toBe(false);
  });

  it("does not record an empty normalized search", async () => {
    expect(await recordDemandEvent(search({ query: " !! " }), T0)).toEqual({ recorded: false });
    expect(await recordDemandEvent(search({ query: undefined }), T0)).toEqual({ recorded: false });
    expect(await prisma.demandEvent.count()).toBe(0);
  });

  it("dedupes LISTING_VIEW and LISTING_SAVE per actor+listing, independently by type", async () => {
    const v = { type: "LISTING_VIEW" as const, actorKey: "a1", userAgent: UA, listingId: "l1" };
    expect((await recordDemandEvent(v, T0)).recorded).toBe(true);
    expect((await recordDemandEvent(v, hr(1))).recorded).toBe(false);
    expect((await recordDemandEvent({ ...v, listingId: "l2" }, hr(1))).recorded).toBe(true);
    expect((await recordDemandEvent({ ...v, type: "LISTING_SAVE" }, hr(1))).recorded).toBe(true);
    expect((await recordDemandEvent({ ...v, type: "LISTING_SAVE" }, hr(2))).recorded).toBe(false);
    expect((await recordDemandEvent(v, hr(25))).recorded).toBe(true);
  });

  it("filters bots and does not store the user agent", async () => {
    expect(await recordDemandEvent(search({ userAgent: "WhatsApp/2.23" }), T0)).toEqual({ recorded: false });
    expect(await recordDemandEvent(search({ userAgent: null }), T0)).toEqual({ recorded: false });
    expect(await prisma.demandEvent.count()).toBe(0);
    await recordDemandEvent(search(), T0);
    expect(JSON.stringify(await prisma.demandEvent.findFirstOrThrow())).not.toContain("Mozilla");
  });

  it("always records other types", async () => {
    const e = { type: "REQUEST_CREATED" as const, actorKey: "a1", userAgent: UA, requestId: "r1", kind: "RETAIL" as const, quantity: 2, pricePesewas: 5000 };
    expect((await recordDemandEvent(e, T0)).recorded).toBe(true);
    expect((await recordDemandEvent(e, hr(1))).recorded).toBe(true);
    expect(await prisma.demandEvent.count()).toBe(2);
  });
});
