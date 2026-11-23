import { beforeEach, describe, expect, it } from "vitest";
import { hit } from "@/lib/auth/rate-limit";
import { resetDb } from "../../helpers/db";

const T0 = new Date("2026-01-01T10:00:00Z");
const WINDOW = 15 * 60_000;

describe("hit", () => {
  beforeEach(resetDb);

  it("allows 3 then refuses the 4th within the window, and allows again after it", async () => {
    const r1 = await hit("k1", 3, WINDOW, T0);
    const r2 = await hit("k1", 3, WINDOW, new Date(T0.getTime() + 1000));
    const r3 = await hit("k1", 3, WINDOW, new Date(T0.getTime() + 2000));
    const r4 = await hit("k1", 3, WINDOW, new Date(T0.getTime() + 3000));
    expect([r1, r2, r3, r4].map((r) => r.ok)).toEqual([true, true, true, false]);
    expect([r1, r2, r3, r4].map((r) => r.remaining)).toEqual([2, 1, 0, 0]);
    const later = await hit("k1", 3, WINDOW, new Date(T0.getTime() + WINDOW + 3000));
    expect(later.ok).toBe(true);
  });

  it("keeps keys independent", async () => {
    await hit("a", 1, WINDOW, T0);
    expect((await hit("a", 1, WINDOW, T0)).ok).toBe(false);
    expect((await hit("b", 1, WINDOW, T0)).ok).toBe(true);
  });

  it("10 concurrent hits with limit 5 yield exactly 5 ok", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => hit("race", 5, WINDOW, T0)),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(5);
  });
});
