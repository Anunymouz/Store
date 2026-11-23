import { describe, expect, it } from "vitest";
import { seesBuyerDemand } from "@/lib/auth/viewer";

describe("seesBuyerDemand (spec §3.1: the What buyers need rail)", () => {
  it("is shown to sellers and importers", () => {
    expect(seesBuyerDemand(["SELLER"])).toBe(true);
    expect(seesBuyerDemand(["IMPORTER"])).toBe(true);
    expect(seesBuyerDemand(["BUYER", "SELLER"])).toBe(true);
  });

  it("is hidden from visitors and buyers", () => {
    expect(seesBuyerDemand(null)).toBe(false);
    expect(seesBuyerDemand(undefined)).toBe(false);
    expect(seesBuyerDemand([])).toBe(false);
    expect(seesBuyerDemand(["BUYER"])).toBe(false);
  });
});
