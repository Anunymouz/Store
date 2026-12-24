import { Share2 } from "lucide-react";
import { ArrowsMark } from "@/components/ArrowsMark";
import { buttonClass } from "@/components/ui/Button";
import { whatsappShareHref } from "@/lib/requests/links";

/** The moment after posting: the mark's arrows come in, and the one useful next step is to share the sign. */
export function PostedPanel({ title, shareUrl }: { title: string; shareUrl: string }) {
  return (
    <section
      aria-labelledby="posted-title"
      className="flex flex-col items-center gap-4 rounded-card bg-amber-tint px-5 py-6 text-center md:flex-row md:gap-6 md:px-7 md:text-left"
    >
      <ArrowsMark tone="teal" className="size-20 shrink-0" />
      <div className="flex flex-1 flex-col gap-1">
        <h2 id="posted-title" className="font-display text-[28px] leading-tight tracking-[-0.03em] text-ink">
          Your sign is up
        </h2>
        <p className="text-muted">We&apos;ll tell you when a seller sends a price. Share it so more sellers see it.</p>
      </div>
      <a
        href={whatsappShareHref(title, shareUrl)}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass("primary", "lg", "w-full shrink-0 no-underline md:w-auto")}
      >
        <Share2 size={18} aria-hidden="true" />
        Share on WhatsApp
      </a>
    </section>
  );
}
