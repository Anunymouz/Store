import { FREE_DAILY_OFFER_CAP } from "@/lib/config";
import type { OfferErrorCode } from "@/lib/offers/service";

export const OFFER_ERRORS: Record<OfferErrorCode | "not_found", string> = {
  invalid: "Please check your price, note and availability, then try again.",
  not_seller: "Only sellers can send offers. Add selling to your account first.",
  own_request: "You can't send an offer on your own request.",
  request_closed: "This request is no longer open.",
  duplicate_offer: "You've already sent an offer on this request. You can edit it below.",
  daily_cap_reached: `You've used your ${FREE_DAILY_OFFER_CAP} free offers today. They reset at midnight.`,
  not_found: "That request no longer exists.",
};

export function offerErrorMessage(code: string): string | null {
  return Object.hasOwn(OFFER_ERRORS, code) ? OFFER_ERRORS[code as keyof typeof OFFER_ERRORS] : null;
}
