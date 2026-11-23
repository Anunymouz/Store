import { describe, expect, it } from "vitest";
import { shortWhen } from "@/lib/when";

// Accra is UTC+0 all year, so UTC instants read the same there.
const now = new Date("2026-11-23T15:00:00Z");

describe("shortWhen", () => {
  it("shows the time for today", () => {
    expect(shortWhen(new Date("2026-11-23T09:05:00Z"), now)).toBe("09:05");
  });
  it("shows Yesterday for the day before", () => {
    expect(shortWhen(new Date("2026-11-22T23:59:00Z"), now)).toBe("Yesterday");
  });
  it("shows day and month earlier this year", () => {
    expect(shortWhen(new Date("2026-03-04T12:00:00Z"), now)).toBe("4 Mar");
  });
  it("adds the year for older dates", () => {
    expect(shortWhen(new Date("2025-12-31T12:00:00Z"), now)).toBe("31 Dec 2025");
  });
});
