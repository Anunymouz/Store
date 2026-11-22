import { describe, expect, it } from "vitest";
import { offerErrorMessage, OFFER_ERRORS } from "@/app/requests/[id]/offer-errors";

describe("offerErrorMessage", () => {
  it("uses the exact cap copy", () => {
    expect(offerErrorMessage("daily_cap_reached")).toBe("You've used your 5 free offers today. They reset at midnight.");
  });
  it("covers every OfferError code in plain English", () => {
    for (const code of ["invalid", "not_seller", "own_request", "request_closed", "duplicate_offer", "daily_cap_reached", "not_found"]) {
      expect(OFFER_ERRORS[code as keyof typeof OFFER_ERRORS]).toMatch(/\S/);
    }
  });
  it("returns null for unknown codes, including prototype keys", () => {
    expect(offerErrorMessage("boom")).toBeNull();
    expect(offerErrorMessage("constructor")).toBeNull();
  });
});
