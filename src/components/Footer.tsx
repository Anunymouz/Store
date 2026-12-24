import Link from "next/link";
import { socialLinks, type SocialName } from "@/lib/social";

const gutter = "mx-auto w-full max-w-[1440px] px-4 md:px-8 lg:px-20";

const columnTitle = "font-display text-base text-white";
const link =
  "inline-flex min-h-11 items-center text-[15px] text-[#cfe7e2] no-underline transition-colors hover:text-white hover:underline";

function Icon({ name }: { name: SocialName }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "Instagram":
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17" cy="7" r="0.6" fill="currentColor" />
        </svg>
      );
    case "TikTok":
      return (
        <svg {...common}>
          <path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5" />
          <path d="M14 4c.3 2.3 1.9 3.9 4.5 4.2" />
        </svg>
      );
    case "X":
      return (
        <svg {...common}>
          <path d="M4.5 4h4l11 16h-4z" />
          <path d="M19.5 4l-6.2 7M4.5 20l6.2-7" />
        </svg>
      );
    case "Facebook":
      return (
        <svg {...common}>
          <path d="M14.5 21v-8.5H17l.5-3h-3V7.7c0-1 .4-1.6 1.7-1.6h1.4V3.4c-.3 0-1.2-.2-2.2-.2-2.3 0-3.9 1.4-3.9 4v2.3H9v3h2.5V21" />
        </svg>
      );
    case "WhatsApp":
      return (
        <svg {...common}>
          <path d="M4 20l1.3-4.2A8 8 0 1 1 8.4 18.8z" />
          <path d="M9 9.2c0 3 2.8 5.8 5.8 5.8l1-1.3-1.8-1-.8.7a4 4 0 0 1-1.8-1.8l.7-.8-1-1.8z" />
        </svg>
      );
  }
}

/** Every-page footer: ink ground, three columns that stack on a phone, and room above the bottom bar. */
export function Footer() {
  const socials = socialLinks();
  return (
    <footer data-shell-footer className="on-dark bg-ink pb-28 pt-12 text-white lg:pb-10 lg:pt-16">
      <div className={gutter}>
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="md:col-span-2 lg:col-span-1">
            <Link href="/" aria-label="Needam home" className="inline-flex min-h-11 items-center rounded-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/needam-logo-white.svg" alt="" width={191} height={36} className="h-9 w-auto" />
            </Link>
            <p className="mt-3 max-w-[32ch] text-[15px] leading-relaxed text-[#cfe7e2]">
              Say what you need. Sellers come to you.
            </p>
          </div>

          <nav aria-label="Needam">
            <h2 className={columnTitle}>Needam</h2>
            <ul className="mt-2">
              <li><Link href="/about" className={link}>About us</Link></li>
              <li><Link href="/how-it-works" className={link}>How it works</Link></li>
              <li><Link href="/listings/new" className={link}>Sell on Needam</Link></li>
              <li><Link href="/help" className={link}>Help &amp; contact</Link></li>
            </ul>
          </nav>

          <nav aria-label="Legal">
            <h2 className={columnTitle}>Legal</h2>
            <ul className="mt-2">
              <li><Link href="/privacy" className={link}>Privacy policy</Link></li>
              <li><Link href="/terms" className={link}>Terms and conditions</Link></li>
            </ul>
          </nav>

          {socials.length > 0 && (
            <nav aria-label="Follow us">
              <h2 className={columnTitle}>Follow us</h2>
              <ul className="-ml-2.5 mt-2 flex flex-wrap gap-1">
                {socials.map(({ name, href }) => (
                  <li key={name}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Needam on ${name}`}
                      className="flex size-11 items-center justify-center rounded-full text-[#cfe7e2] transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <Icon name={name} />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>

        <p className="mt-12 border-t border-white/15 pt-6 text-sm text-[#cfe7e2]">© 2026 Needam · Made in Ghana</p>
      </div>
    </footer>
  );
}
