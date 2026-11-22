import { parseCedisToPesewas } from "@/lib/money";
import { pesewas } from "@/lib/requests/schema";

export type RawParams = Record<string, string | string[] | undefined>;

export type BrowseParams = {
  q?: string;
  categoryId?: string;
  regionId?: string;
  condition?: "NEW" | "USED";
  minPricePesewas?: number;
  maxPricePesewas?: number;
  page: number;
};

const str = (v: string | string[] | undefined, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().slice(0, max);
  return t || undefined;
};

const price = (v: string | string[] | undefined): number | undefined => {
  const t = str(v, 20);
  const p = t ? parseCedisToPesewas(t) : null;
  // Out-of-range values are dropped (same bound as stored prices) before they reach SQL.
  return p !== null && p !== undefined && pesewas.safeParse(p).success ? p : undefined;
};

/** Sanitises URL params for the home / search page; anything unexpected is dropped. */
export function parseBrowseParams(sp: RawParams): BrowseParams {
  const n = typeof sp.page === "string" ? Math.floor(Number(sp.page)) : 1;
  const page = Number.isFinite(n) ? Math.min(1000, Math.max(1, n)) : 1;
  const condition = sp.condition === "NEW" || sp.condition === "USED" ? sp.condition : undefined;
  let minPricePesewas = price(sp.min);
  let maxPricePesewas = price(sp.max);
  if (minPricePesewas !== undefined && maxPricePesewas !== undefined && minPricePesewas > maxPricePesewas) {
    [minPricePesewas, maxPricePesewas] = [maxPricePesewas, minPricePesewas];
  }
  return {
    q: str(sp.q, 100),
    categoryId: str(sp.category, 64),
    regionId: str(sp.region, 64),
    condition,
    minPricePesewas,
    maxPricePesewas,
    page,
  };
}

/** Builds a browse URL (`/` or `/listings`) from params, overriding some; defaults are omitted. */
export function browseHref(
  base: "/" | "/listings",
  p: BrowseParams,
  over: Partial<{ categoryId: string; page: number }> = {},
): string {
  const m = { ...p, ...over };
  const q = new URLSearchParams();
  if (m.q) q.set("q", m.q);
  if (m.categoryId) q.set("category", m.categoryId);
  if (m.regionId) q.set("region", m.regionId);
  if (m.condition) q.set("condition", m.condition);
  // Plain cedi numbers so the URL round-trips through parseBrowseParams.
  if (m.minPricePesewas !== undefined) q.set("min", String(m.minPricePesewas / 100));
  if (m.maxPricePesewas !== undefined) q.set("max", String(m.maxPricePesewas / 100));
  if (m.page > 1) q.set("page", String(m.page));
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}
