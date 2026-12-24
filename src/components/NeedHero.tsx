"use client";

import Form from "next/form";
import { useState } from "react";
import { gutter } from "@/components/gutter";
import { ChipButton } from "@/components/BudgetChips";
import { Board } from "@/components/ui/Board";
import { buttonClass } from "@/components/ui/Button";
import { PriceTag } from "@/components/ui/PriceTag";

/** Made-up examples, always shown under the words "Example offers". They are never real requests or sellers. */
const EXAMPLES = [
  {
    title: "3-seater sofa",
    where: "Kumasi, Ashanti",
    budget: "Up to GH₵3,000",
    offers: [
      { price: 280_000, note: "Available today" },
      { price: 295_000, note: "Free delivery" },
      { price: 270_000, note: "This week" },
    ],
  },
  {
    title: "iPhone 12, 128GB",
    where: "Accra, Greater Accra",
    budget: "Up to GH₵3,500",
    offers: [
      { price: 320_000, note: "Available today" },
      { price: 335_000, note: "With charger" },
      { price: 310_000, note: "Tomorrow" },
    ],
  },
  {
    title: "Solar for two rooms",
    where: "Tamale, Northern",
    budget: "Up to GH₵7,000",
    offers: [
      { price: 620_000, note: "Installed" },
      { price: 680_000, note: "This week" },
      { price: 645_000, note: "Available today" },
    ],
  },
];

/**
 * Home's opening for visitors and buyers: say what you need and watch it go up on a sign. Until something is
 * typed, a labelled example shows offers arriving. A plain GET form, so it works before (or without) JavaScript.
 */
export function NeedHero() {
  const [need, setNeed] = useState("");
  const [pick, setPick] = useState(0);
  const [run, setRun] = useState(0);
  const typed = need.trim();
  const example = EXAMPLES[pick];

  return (
    <section aria-labelledby="need-title" data-request-cta className="mt-2 overflow-x-clip bg-amber-tint">
      <div className={`${gutter} grid items-center gap-x-14 gap-y-5 pb-5 pt-6 md:pt-10 lg:grid-cols-2 lg:py-12`}>
        <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
          <h1
            id="need-title"
            className="font-display text-balance text-[33px] leading-[1.04] tracking-[-0.035em] text-ink md:text-[44px] lg:text-[56px]"
          >
            Say what you need. Sellers come to you.
          </h1>
          <p className="hidden max-w-[44ch] text-lg text-muted md:block">
            Put up a sign for free. Sellers send you their prices, and your phone number stays private.
          </p>
          <Form action="/requests/new" className="flex flex-col gap-2.5 sm:flex-row">
            <label htmlFor="need" className="sr-only">
              What do you need?
            </label>
            <input
              id="need"
              name="title"
              value={need}
              onChange={(e) => setNeed(e.target.value)}
              maxLength={120}
              autoComplete="off"
              placeholder="I need a…"
              className="min-h-[52px] min-w-0 rounded-xl border border-field bg-white px-4 text-lg text-ink placeholder:text-muted sm:flex-1"
            />
            <button type="submit" className={buttonClass("amber", "lg", "shrink-0")}>
              Post a request
            </button>
          </Form>
          <div role="group" aria-label="See an example" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 *:shrink-0">
            {EXAMPLES.map((e, i) => (
              <ChipButton
                key={e.title}
                on={!typed && i === pick}
                onClick={() => {
                  setNeed("");
                  setPick(i);
                  setRun(run + 1);
                }}
              >
                {e.title}
              </ChipButton>
            ))}
          </div>
        </div>

        <div className="flex min-h-[322px] min-w-0 flex-col lg:min-h-[372px] lg:justify-center">
          {typed ? (
            <>
              <Board size="preview" kind="Your sign" title={typed} budget="Your budget, your town" />
              <p className="px-3.5 pt-3 text-[15px] text-muted">Post it, and sellers who match can send you their price.</p>
            </>
          ) : (
            <>
              <Board size="preview" kind="Retail" where={example.where} title={example.title} budget={example.budget} note="3 offers" />
              <ul key={`${pick}-${run}`} aria-label="Example offers" className="relative -mt-2.5 flex flex-col gap-2 px-3.5 md:px-7">
                {example.offers.map((o) => (
                  <li
                    key={o.price}
                    className="offer-slip flex items-center justify-between gap-3 rounded-xl bg-white px-4 py-2.5 shadow-[0_6px_18px_rgba(15,46,42,0.14)]"
                  >
                    <PriceTag pesewas={o.price} size="phone" />
                    <span className="text-sm text-muted">{o.note}</span>
                  </li>
                ))}
              </ul>
              <p className="flex items-center justify-center gap-1 pt-1 text-sm text-muted">
                Example offers.
                <button
                  type="button"
                  onClick={() => setRun(run + 1)}
                  className="min-h-11 cursor-pointer rounded-lg px-1.5 font-semibold text-teal underline underline-offset-[3px] motion-reduce:hidden"
                >
                  Play again
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
