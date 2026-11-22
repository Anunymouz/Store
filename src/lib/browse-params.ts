export type RawParams = Record<string, string | string[] | undefined>;

export type BrowseParams = {
  q?: string;
  categoryId?: string;
  regionId?: string;
  condition?: "NEW" | "USED";
  page: number;
};

const str = (v: string | string[] | undefined, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().slice(0, max);
  return t || undefined;
};

/** Sanitises URL params for the home / search page; anything unexpected is dropped. */
export function parseBrowseParams(sp: RawParams): BrowseParams {
  const n = typeof sp.page === "string" ? Math.floor(Number(sp.page)) : 1;
  const page = Number.isFinite(n) ? Math.min(1000, Math.max(1, n)) : 1;
  const condition = sp.condition === "NEW" || sp.condition === "USED" ? sp.condition : undefined;
  return {
    q: str(sp.q, 100),
    categoryId: str(sp.category, 64),
    regionId: str(sp.region, 64),
    condition,
    page,
  };
}
