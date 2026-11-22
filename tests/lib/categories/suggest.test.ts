import { describe, expect, it } from "vitest";
import { suggestCategory } from "@/lib/categories/suggest";

describe("suggestCategory", () => {
  it("matches keywords", async () => {
    expect((await suggestCategory("Need a 3 seater sofa"))?.slug).toBe("furniture");
    expect((await suggestCategory("iPhone 13 pro"))?.slug).toBe("phones-tablets");
  });
  it("handles plurals and multi-word keywords", async () => {
    expect((await suggestCategory("two sofas"))?.slug).toBe("furniture");
    expect((await suggestCategory("solar panels and inverter"))?.slug).toBe("solar-power");
  });
  it("returns null when nothing matches", async () => {
    expect(await suggestCategory("xyz")).toBeNull();
  });
  it("ties go to lower sortOrder", async () => {
    const c = await suggestCategory("bicycle");
    expect(["babies-kids", "sports-outdoors"]).toContain(c?.slug);
    expect(c?.slug).toBe("babies-kids");
  });
});
