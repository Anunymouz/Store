export type SocialName = "Instagram" | "TikTok" | "X" | "Facebook" | "WhatsApp";

const SOURCES: { name: SocialName; key: string }[] = [
  { name: "Instagram", key: "SOCIAL_INSTAGRAM_URL" },
  { name: "TikTok", key: "SOCIAL_TIKTOK_URL" },
  { name: "X", key: "SOCIAL_X_URL" },
  { name: "Facebook", key: "SOCIAL_FACEBOOK_URL" },
  { name: "WhatsApp", key: "SOCIAL_WHATSAPP_URL" },
];

/** Footer social links: only the accounts that have a valid https:// URL configured, so there are no dead links. */
export function socialLinks(env: Record<string, string | undefined> = process.env): { name: SocialName; href: string }[] {
  const out: { name: SocialName; href: string }[] = [];
  for (const { name, key } of SOURCES) {
    const raw = env[key]?.trim();
    if (!raw) continue;
    try {
      const url = new URL(raw);
      if (url.protocol === "https:" && url.hostname) out.push({ name, href: url.href });
    } catch {
      // not a URL: skip
    }
  }
  return out;
}
