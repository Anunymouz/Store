import { describe, expect, it } from "vitest";
import { parseBrowseParams } from "@/lib/browse-params";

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
