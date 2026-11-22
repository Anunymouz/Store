import { describe, expect, it } from "vitest";
import { checkPhotos } from "@/components/PhotoInput";

const MB = 1024 * 1024;
const f = (n: number, size = 1 * MB) => Array.from({ length: n }, (_, i) => ({ name: `p${i}.jpg`, size }));

describe("checkPhotos", () => {
  it("accepts a full set of 5MB photos", () => expect(checkPhotos(f(6, 5 * MB), 6)).toBeNull());
  it("accepts no files", () => expect(checkPhotos([], 6)).toBeNull());
  it("rejects too many photos with friendly copy", () => expect(checkPhotos(f(7), 6)).toBe("You can add up to 6 photos. Please pick fewer."));
  it("rejects a single photo over 5MB", () => expect(checkPhotos([{ name: "big.jpg", size: 5 * MB + 1 }], 6)).toBe("big.jpg is too large. Each photo can be up to 5MB."));
});
