import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { resetDb } from "./helpers/db";

describe("smoke", () => {
  it("connects to the test database", async () => {
    expect(await prisma.$queryRaw`SELECT 1 as ok`).toEqual([{ ok: 1 }]);
  });

  it("resetDb runs without error", async () => {
    await expect(resetDb()).resolves.toBeUndefined();
  });
});
