import { describe, expect, it } from "vitest";
import { normalizeGhanaPhone } from "@/lib/phone";

describe("normalizeGhanaPhone", () => {
  it.each(["0244123456", "244123456", "233244123456", "+233 24 412 3456"])("accepts %s", (input) => {
    expect(normalizeGhanaPhone(input)).toBe("+233244123456");
  });

  it("rejects landlines, short numbers and junk", () => {
    expect(normalizeGhanaPhone("0301234567")).toBeNull();
    expect(normalizeGhanaPhone("02441234")).toBeNull();
    expect(normalizeGhanaPhone("abc")).toBeNull();
  });
});
