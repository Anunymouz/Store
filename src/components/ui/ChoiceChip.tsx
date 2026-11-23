import { Check } from "lucide-react";

const LOOK = {
  chip: "border border-field bg-white text-ink not-has-checked:hover:border-teal has-[:checked]:border-teal",
  segment: "text-muted not-has-checked:hover:text-ink has-[:checked]:shadow-[0_2px_6px_rgba(15,46,42,0.18)]",
} as const;

/**
 * A pill-shaped checkbox or radio (coverage pickers, the Retail / Wholesale switch). The real input covers
 * the whole 44px pill, invisible, so a tap anywhere lands on it; the pill shows checked and focus states.
 * `srSuffix` adds words to the accessible name only (e.g. "Furniture" + "wholesale"). `segment` is the borderless
 * look for a segmented control, where the chips sit together on a surface track.
 */
export function ChoiceChip({
  label,
  srSuffix,
  look = "chip",
  className = "",
  ...input
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  type: "checkbox" | "radio";
  label: React.ReactNode;
  srSuffix?: string;
  look?: keyof typeof LOOK;
}) {
  return (
    <label
      className={`relative inline-flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-pill px-4 text-[15px] font-semibold transition-colors ${LOOK[look]} has-[:checked]:bg-teal has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 ${className}`.trim()}
    >
      <input {...input} className="peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-pill opacity-0 disabled:cursor-not-allowed" />
      {input.type === "checkbox" ? <Check size={16} strokeWidth={2.6} aria-hidden="true" className="hidden shrink-0 peer-checked:block" /> : null}
      <span className="min-w-0 truncate">
        {label}
        {srSuffix ? <span className="sr-only"> {srSuffix}</span> : null}
      </span>
    </label>
  );
}
