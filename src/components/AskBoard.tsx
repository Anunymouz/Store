"use client";

import Link from "next/link";
import { useState } from "react";
import { BudgetChips } from "@/components/BudgetChips";
import { Board } from "@/components/ui/Board";
import { buttonClass } from "@/components/ui/Button";
import { budgetLine, newRequestHref } from "@/lib/requests/links";

/** A search that found nothing becomes a request that is already half written: same words, budget and region. */
export function AskBoard({
  query,
  region,
  budget: initialBudget = "",
  widerHref,
}: {
  query: string;
  region?: { slug: string; name: string };
  budget?: string;
  /** The same search without its filters; only when there are filters to drop. */
  widerHref?: string;
}) {
  const [budget, setBudget] = useState(initialBudget);
  return (
    <section aria-labelledby="ask-title" data-request-cta className="flex w-full max-w-[600px] flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h1 id="ask-title" className="font-display text-balance text-[30px] leading-[1.08] tracking-[-0.03em] text-ink md:text-[38px]">
          {widerHref ? "Nothing matches that yet. Ask for it." : "Nobody has listed that yet. Ask for it."}
        </h1>
        <p className="text-muted">We&apos;ve started your sign. Choose the most you&apos;d pay and put it up. It&apos;s free.</p>
      </header>
      <Board size="preview" kind="Wanted" where={region?.name} title={query} budget={budgetLine(budget) ?? "No budget given"} />
      <BudgetChips value={budget} onPick={setBudget} />
      <Link href={newRequestHref({ title: query, budget, region: region?.slug })} className={buttonClass("amber", "lg", "no-underline")}>
        Put up this sign
      </Link>
      <p className="flex flex-wrap gap-x-5 border-t border-line pt-3 text-[15px] font-semibold">
        {widerHref ? (
          <Link href={widerHref} className="flex min-h-11 items-center">
            Search without filters
          </Link>
        ) : null}
        <Link href="/" className="flex min-h-11 items-center">
          Browse everything
        </Link>
      </p>
    </section>
  );
}
