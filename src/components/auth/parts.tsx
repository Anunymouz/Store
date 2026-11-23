import { CircleAlert, Info } from "lucide-react";

/** Small shared pieces of the auth card's steps. */

/** Where the card is (`here`) and where to go after signing in (`next`); every card form posts both. */
export type Place = { here: string; next: string | null };

export function PlaceFields({ here, next }: Place) {
  return (
    <>
      <input type="hidden" name="here" value={here} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
    </>
  );
}

export function CardTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 id="auth-title" className="font-display text-[28px] leading-[1.05] tracking-[-0.02em] text-balance text-ink">
      {children}
    </h2>
  );
}

/** Error (role=alert) or notice (role=status) above a step's form. */
export function CardMessage({ tone, children }: { tone: "error" | "notice"; children: React.ReactNode }) {
  const Icon = tone === "error" ? CircleAlert : Info;
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-[14px] font-semibold leading-snug ${
        tone === "error" ? "bg-amber-tint text-ink" : "bg-white/80 text-ink"
      }`}
    >
      <Icon size={18} className={`mt-px shrink-0 ${tone === "error" ? "text-[#8a5300]" : "text-teal"}`} aria-hidden="true" />
      {children}
    </p>
  );
}

export const fieldClass =
  "h-12 w-full rounded-xl border-[1.5px] border-field bg-white px-3.5 text-[15px] text-ink placeholder:text-muted transition-colors hover:border-ink/60 focus-visible:border-teal";

export const primaryButtonClass =
  "font-display flex h-[50px] w-full cursor-pointer items-center justify-center rounded-pill bg-teal text-base text-white transition-[background-color,transform] hover:bg-teal-deep motion-safe:active:scale-[0.98]";

export const textLinkClass =
  "inline-flex min-h-11 items-center font-bold text-teal underline-offset-[3px] hover:text-teal-deep hover:underline";

/** Visually hidden but read by screen readers (the mockup's placeholder-led fields keep a real label). */
export const srOnly = "sr-only";
