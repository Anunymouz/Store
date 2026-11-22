import { describe, expect, it } from "vitest";
import { formatPesewas, parseCedisToPesewas } from "@/lib/money";

describe("parseCedisToPesewas", () => {
  it.each([
    ["3000", 300000],
    ["3,000", 300000],
    ["3000.50", 300050],
    ["GH₵ 3,000", 300000],
    ["GHS 3000", 300000],
    ["ghc3000", 300000],
    ["3k", 300000],
    ["1.5k", 150000],
    ["0", 0],
  ])("%s -> %s", (i, o) => expect(parseCedisToPesewas(i)).toBe(o));

  it.each(["-5", "", "  ", "abc", "3.456", "3,00", "1..2", "k", "GH₵"])("rejects %j", (i) =>
    expect(parseCedisToPesewas(i)).toBeNull(),
  );
});

describe("formatPesewas", () => {
  it("drops decimals when whole", () => {
    expect(formatPesewas(300000)).toBe("GH₵3,000");
    expect(formatPesewas(300050)).toBe("GH₵3,000.50");
    expect(formatPesewas(5)).toBe("GH₵0.05");
    expect(formatPesewas(123456700)).toBe("GH₵1,234,567");
  });
});
