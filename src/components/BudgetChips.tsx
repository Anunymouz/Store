"use client";

import { formatPesewas } from "@/lib/money";
import { budgetPesewas } from "@/lib/requests/links";

const AMOUNTS = [500, 1000, 3000, 5000];

/** Shortcut amounts for "the most you'd pay", in cedis. "Not sure" clears the budget. */
export function BudgetChips({ value, onPick }: { value: string; onPick: (value: string) => void }) {
  const current = budgetPesewas(value);
  const options = [
    ...AMOUNTS.map((a) => ({ value: String(a), label: formatPesewas(a * 100), on: current === a * 100 })),
    { value: "", label: "Not sure", on: value.trim() === "" },
  ];
  return (
    <div role="group" aria-label="Most you'd pay" className="flex flex-wrap gap-2">
      {options.map((o) => (
        <ChipButton key={o.label} on={o.on} onClick={() => onPick(o.value)}>
          {o.label}
        </ChipButton>
      ))}
    </div>
  );
}

/** A chip that acts at once (ChoiceChip is the form-field version). */
export function ChipButton({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 cursor-pointer rounded-pill border px-4 text-[15px] font-semibold transition-[background-color,border-color,transform] motion-safe:active:scale-[0.97] ${
        on ? "border-teal bg-teal text-white" : "border-field bg-white text-ink hover:border-teal"
      }`}
    >
      {children}
    </button>
  );
}
