import { formatPesewas } from "@/lib/money";

export type PriceSize = "card" | "phone" | "page";

/** Prices are Bricolage 800, ink: 24px on laptop cards, 21px on phone cards, 36px on a detail page. */
const SIZE: Record<PriceSize, string> = {
  card: "text-[24px]",
  phone: "text-[21px]",
  page: "text-[36px]",
};

export function PriceTag({ pesewas, size = "card", className = "" }: { pesewas: number; size?: PriceSize; className?: string }) {
  return (
    <span className={`font-display tabular leading-[1.1] text-ink ${SIZE[size]} ${className}`.trim()}>{formatPesewas(pesewas)}</span>
  );
}
