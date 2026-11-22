import { formatPesewas } from "@/lib/money";

type Budget = { budgetMinPesewas: number | null; budgetMaxPesewas: number | null };

/** "GH₵3,000", "Up to GH₵3,000", "From GH₵1,000" or "GH₵1,000 to GH₵3,000"; null when no budget. */
export function formatBudget({ budgetMinPesewas: min, budgetMaxPesewas: max }: Budget): string | null {
  if (min !== null && max !== null) return min === max ? formatPesewas(max) : `${formatPesewas(min)} to ${formatPesewas(max)}`;
  if (max !== null) return max === 0 ? null : `Up to ${formatPesewas(max)}`;
  if (min !== null) return `From ${formatPesewas(min)}`;
  return null;
}

export const NEEDED_BY_LABEL = {
  ASAP: "As soon as possible",
  THIS_WEEK: "This week",
  THIS_MONTH: "This month",
  FLEXIBLE: "Flexible",
} as const;

export const CONDITION_LABEL = { NEW: "New", USED: "Used", ANY: "New or used" } as const;
