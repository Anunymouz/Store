import { formatPesewas, parseCedisToPesewas } from "@/lib/money";
import { pesewas } from "@/lib/requests/schema";

const TITLE_MAX = 120;

/** What a link may carry into the request form: a title, the most the buyer would pay (cedis) and a region slug. */
export type RequestDraft = { title?: string; budget?: string; region?: string };

/** `/requests/new`, pre-filled. Empty parts are left out. */
export function newRequestHref(draft: RequestDraft = {}): string {
  const parts = (["title", "budget", "region"] as const).flatMap((k) => {
    const v = draft[k]?.trim();
    return v ? [`${k}=${encodeURIComponent(v)}`] : [];
  });
  return parts.length > 0 ? `/requests/new?${parts.join("&")}` : "/requests/new";
}

/** Reads the draft back from URL params. Anything unexpected is dropped, so a bad link still opens a clean form. */
export function parseRequestDraft(sp: Record<string, string | string[] | undefined>): RequestDraft {
  const str = (v: string | string[] | undefined, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const title = str(sp.title, TITLE_MAX);
  const budget = str(sp.budget, 20);
  const region = str(sp.region, 64);
  return {
    title: title || undefined,
    budget: budgetPesewas(budget) !== null ? budget : undefined,
    region: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(region) ? region : undefined,
  };
}

/** A typed budget in pesewas, or null when it is empty, zero, unreadable or out of range. */
export function budgetPesewas(text: string): number | null {
  const p = parseCedisToPesewas(text);
  return p !== null && p > 0 && pesewas.safeParse(p).success ? p : null;
}

/** The budget line a request's board will show for this typed budget. */
export function budgetLine(text: string): string | null {
  const p = budgetPesewas(text);
  return p === null ? null : `Up to ${formatPesewas(p)}`;
}

export function whatsappShareHref(title: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`;
}
