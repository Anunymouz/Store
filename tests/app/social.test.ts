import { describe, expect, it } from "vitest";
import { socialLinks } from "@/lib/social";

describe("socialLinks", () => {
  it("returns nothing when nothing is configured", () => {
    expect(socialLinks({})).toEqual([]);
  });
  it("returns only https URLs, in a fixed order", () => {
    const links = socialLinks({
      SOCIAL_TIKTOK_URL: "https://tiktok.com/@needam",
      SOCIAL_INSTAGRAM_URL: "https://instagram.com/needam",
      SOCIAL_X_URL: "",
      SOCIAL_FACEBOOK_URL: "javascript:alert(1)",
      SOCIAL_WHATSAPP_URL: "http://wa.me/233000000000",
    });
    expect(links).toEqual([
      { name: "Instagram", href: "https://instagram.com/needam" },
      { name: "TikTok", href: "https://tiktok.com/@needam" },
    ]);
  });
  it("trims whitespace and rejects malformed URLs", () => {
    expect(socialLinks({ SOCIAL_X_URL: "  https://x.com/needam  " })).toEqual([{ name: "X", href: "https://x.com/needam" }]);
    expect(socialLinks({ SOCIAL_X_URL: "https://" })).toEqual([]);
    expect(socialLinks({ SOCIAL_X_URL: "not a url" })).toEqual([]);
  });
});
