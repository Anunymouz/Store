import type { Category } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizeQuery } from "@/lib/demand/record";

const singular = (w: string) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);
const stem = (text: string) => normalizeQuery(text).split(" ").filter(Boolean).map(singular).join(" ");

/** Category with most keyword hits in the title; ties go to the lower sortOrder; none -> null. */
export async function suggestCategory(title: string): Promise<Category | null> {
  const haystack = ` ${stem(title)} `;
  if (!haystack.trim()) return null;
  const categories = await prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { slug: "asc" }] });
  let best: Category | null = null;
  let bestHits = 0;
  for (const c of categories) {
    let hits = 0;
    for (const k of c.keywords) {
      const kw = stem(k);
      if (kw && haystack.includes(` ${kw} `)) hits++;
    }
    if (hits > bestHits) {
      best = c;
      bestHits = hits;
    }
  }
  return best;
}
