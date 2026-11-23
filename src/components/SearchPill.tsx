"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Search } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { buttonClass } from "@/components/ui/Button";
import { formatPesewas, parseCedisToPesewas } from "@/lib/money";

export type RegionChoice = { slug: string; name: string };

const TITLE = "Search Needam";

/**
 * What · Where · Budget. A GET form to `/` (q, region slug, max cedis). Laptop/tablet: one pill on its own row;
 * phone: a pill button that opens a Sheet with the same three fields. Empty fields are left out of the URL.
 */
export function SearchPill({ regions }: { regions: RegionChoice[] }) {
  const sp = useSearchParams();
  const router = useRouter();
  const current = { q: sp.get("q") ?? "", region: sp.get("region") ?? "", max: sp.get("max") ?? "" };
  // Remount the fields when the URL changes so they always show the search in force.
  const key = `${current.q}|${current.region}|${current.max}`;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const out = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) {
      const t = String(v).trim();
      if (t) out.set(k, t);
    }
    e.currentTarget.closest("dialog")?.close();
    const s = out.toString();
    router.push(s ? `/?${s}` : "/");
  };

  return (
    <>
      <PillForm key={`pill-${key}`} regions={regions} current={current} onSubmit={submit} />
      <div className="md:hidden">
        <Sheet title={TITLE} trigger={<PhoneSummary regions={regions} current={current} />} triggerClassName={phoneTrigger}>
          <SheetForm key={`sheet-${key}`} regions={regions} current={current} onSubmit={submit} />
        </Sheet>
      </div>
    </>
  );
}

type Current = { q: string; region: string; max: string };
type FormProps = { regions: RegionChoice[]; current: Current; onSubmit: (e: FormEvent<HTMLFormElement>) => void };

const segment =
  "flex min-w-0 cursor-text flex-col justify-center gap-0.5 self-stretch rounded-pill px-6 transition-colors hover:bg-surface focus-within:bg-surface has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-teal";
const segLabel = "text-xs font-bold text-ink";
const segField =
  "w-full min-w-0 border-0 bg-transparent p-0 text-[15px] text-ink placeholder:text-muted focus:outline-none focus-visible:outline-none";

function PillForm({ regions, current, onSubmit }: FormProps) {
  const [region, setRegion] = useState(current.region);
  return (
    <form
      action="/"
      method="get"
      role="search"
      aria-label={TITLE}
      onSubmit={onSubmit}
      className="mx-auto hidden h-[66px] w-full max-w-[860px] items-center rounded-pill border border-line bg-white shadow-[0_6px_22px_rgba(15,46,42,0.10)] transition-shadow focus-within:shadow-[0_10px_30px_rgba(15,46,42,0.16)] md:flex"
    >
      <label htmlFor="pill-q" className={`${segment} flex-[1.4] pl-7`}>
        <span className={segLabel}>What</span>
        <input
          id="pill-q"
          name="q"
          type="search"
          maxLength={100}
          defaultValue={current.q}
          placeholder="Search phones, sofas, solar…"
          className={`${segField} [&::-webkit-search-cancel-button]:hidden`}
        />
      </label>
      <span aria-hidden="true" className="h-8 w-px shrink-0 bg-line" />
      <label htmlFor="pill-region" className={`${segment} relative flex-1 cursor-pointer`}>
        <span className={segLabel}>Where</span>
        <select
          id="pill-region"
          name="region"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className={`${segField} cursor-pointer appearance-none pr-6 ${region ? "" : "text-muted"}`}
        >
          <option value="">All Ghana</option>
          {regions.map((r) => (
            <option key={r.slug} value={r.slug}>
              {r.name}
            </option>
          ))}
        </select>
        <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute bottom-[15px] right-5 text-muted" />
      </label>
      <span aria-hidden="true" className="h-8 w-px shrink-0 bg-line" />
      <label htmlFor="pill-max" className={`${segment} flex-1`}>
        <span className={segLabel}>Budget</span>
        <input
          id="pill-max"
          name="max"
          inputMode="decimal"
          autoComplete="off"
          maxLength={20}
          defaultValue={current.max}
          placeholder="Any price"
          aria-describedby="pill-max-hint"
          className={segField}
        />
        <span id="pill-max-hint" className="sr-only">
          The most you want to pay, in cedis
        </span>
      </label>
      <button
        type="submit"
        aria-label="Search"
        className="mr-[7px] flex size-[52px] shrink-0 cursor-pointer items-center justify-center rounded-pill bg-teal text-white transition-[background-color,transform] hover:bg-teal-deep motion-safe:active:scale-95"
      >
        <Search size={20} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </form>
  );
}

const phoneTrigger =
  "flex h-14 w-full cursor-pointer items-center gap-3 rounded-pill border border-line bg-white pl-5 pr-2 text-left shadow-[0_4px_16px_rgba(15,46,42,0.08)] transition-shadow active:shadow-[0_2px_8px_rgba(15,46,42,0.08)]";

function PhoneSummary({ regions, current }: { regions: RegionChoice[]; current: Current }) {
  const where = regions.find((r) => r.slug === current.region)?.name ?? "All Ghana";
  const maxP = current.max ? parseCedisToPesewas(current.max) : null;
  const budget = maxP !== null ? `Up to ${formatPesewas(maxP)}` : "Any price";
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] font-semibold text-ink">
          <span className="sr-only">{TITLE}: </span>
          {current.q ? current.q : <span aria-hidden="true">{TITLE}</span>}
        </span>
        <span className="truncate text-[13px] text-muted">
          {current.q ? "" : "Anything · "}
          {where} · {budget}
        </span>
      </span>
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-teal text-white">
        <Search size={18} strokeWidth={2.4} />
      </span>
    </>
  );
}

function SheetForm({ regions, current, onSubmit }: FormProps) {
  return (
    <form action="/" method="get" role="search" aria-label={`${TITLE} (sheet)`} onSubmit={onSubmit} className="flex flex-col gap-4">
      <Input
        label="What"
        id="sheet-q"
        name="q"
        type="search"
        maxLength={100}
        defaultValue={current.q}
        placeholder="Search phones, sofas, solar…"
      />
      <Select label="Where" id="sheet-region" name="region" defaultValue={current.region}>
        <option value="">All Ghana</option>
        {regions.map((r) => (
          <option key={r.slug} value={r.slug}>
            {r.name}
          </option>
        ))}
      </Select>
      <Input
        label="Budget"
        id="sheet-max"
        name="max"
        inputMode="decimal"
        autoComplete="off"
        maxLength={20}
        defaultValue={current.max}
        placeholder="Any price"
        hint="The most you want to pay, in cedis"
      />
      <button type="submit" className={buttonClass("primary", "lg", "mt-1 w-full")}>
        <Search size={18} strokeWidth={2.4} aria-hidden="true" />
        Search
      </button>
    </form>
  );
}
