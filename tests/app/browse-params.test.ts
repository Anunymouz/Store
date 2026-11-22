import { describe, expect, it } from "vitest";
import { browseHref, parseBrowseParams } from "@/lib/browse-params";

describe("parseBrowseParams", () => {
  it("clamps page to 1..1000 and defaults to 1", () => {
    expect(parseBrowseParams({}).page).toBe(1);
    expect(parseBrowseParams({ page: "0" }).page).toBe(1);
    expect(parseBrowseParams({ page: "-5" }).page).toBe(1);
    expect(parseBrowseParams({ page: "abc" }).page).toBe(1);
    expect(parseBrowseParams({ page: "2.7" }).page).toBe(2);
    expect(parseBrowseParams({ page: "999999" }).page).toBe(1000);
  });
  it("accepts condition only NEW or USED", () => {
    expect(parseBrowseParams({ condition: "NEW" }).condition).toBe("NEW");
    expect(parseBrowseParams({ condition: "USED" }).condition).toBe("USED");
    expect(parseBrowseParams({ condition: "ANY" }).condition).toBeUndefined();
    expect(parseBrowseParams({ condition: "new" }).condition).toBeUndefined();
  });
  it("drops non-string ids and arrays", () => {
    const p = parseBrowseParams({ category: ["a", "b"], region: undefined, q: ["x"] });
    expect(p.categoryId).toBeUndefined();
    expect(p.regionId).toBeUndefined();
    expect(p.q).toBeUndefined();
    expect(parseBrowseParams({ category: "c1", region: "r1", q: "  sofa " })).toMatchObject({
      categoryId: "c1", regionId: "r1", q: "sofa",
    });
  });
  it("truncates over-long text and drops empty values", () => {
    expect(parseBrowseParams({ q: "x".repeat(500) }).q).toHaveLength(100);
    expect(parseBrowseParams({ q: "   ", category: "" }).q).toBeUndefined();
    expect(parseBrowseParams({ category: "" }).categoryId).toBeUndefined();
  });
});

describe("price filters and browseHref", () => {
  it("parses min/max in cedis to pesewas and drops garbage", () => {
    expect(parseBrowseParams({ min: "100", max: "2,500" })).toMatchObject({ minPricePesewas: 10000, maxPricePesewas: 250000 });
    expect(parseBrowseParams({ min: "abc", max: "-4" }).minPricePesewas).toBeUndefined();
    expect(parseBrowseParams({ max: "-4" }).maxPricePesewas).toBeUndefined();
    expect(parseBrowseParams({ min: ["1"] }).minPricePesewas).toBeUndefined();
  });
  it("round-trips through browseHref", () => {
    const p = parseBrowseParams({ q: "sofa", category: "c1", min: "10.5", max: "99", condition: "USED", page: "3" });
    expect(parseBrowseParams(Object.fromEntries(new URL(browseHref("/listings", p), "http://x").searchParams))).toEqual(p);
    expect(browseHref("/", parseBrowseParams({}))).toBe("/");
    expect(browseHref("/listings", p, { page: 1 })).not.toContain("page=");
  });
});

describe("price bounds", () => {
  it("drops values above the stored-price maximum", () => {
    expect(parseBrowseParams({ max: "99999999999" }).maxPricePesewas).toBeUndefined();
    expect(parseBrowseParams({ min: "9999999999k" }).minPricePesewas).toBeUndefined();
    expect(parseBrowseParams({ max: "10000000" }).maxPricePesewas).toBe(10_000_000_00);
    expect(parseBrowseParams({ max: "10000000.01" }).maxPricePesewas).toBeUndefined();
  });
  it("swaps min and max when reversed", () => {
    const p = parseBrowseParams({ min: "500", max: "100" });
    expect(p.minPricePesewas).toBe(10000);
    expect(p.maxPricePesewas).toBe(50000);
  });
});
