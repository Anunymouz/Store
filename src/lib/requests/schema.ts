import { z } from "zod";
import { MAX_PHOTOS_REQUEST } from "@/lib/config";

export const pesewas = z.number().int().min(0).max(10_000_000_00);

export const createRequestSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().max(2000).optional(),
    categoryId: z.string().min(1),
    kind: z.enum(["RETAIL", "WHOLESALE"]).default("RETAIL"),
    quantity: z.number().int().min(1).max(1_000_000).default(1),
    budgetMinPesewas: pesewas.optional(),
    budgetMaxPesewas: pesewas.optional(),
    regionId: z.string().min(1),
    townId: z.string().min(1).optional(),
    condition: z.enum(["NEW", "USED", "ANY"]).default("ANY"),
    neededBy: z.enum(["ASAP", "THIS_WEEK", "THIS_MONTH", "FLEXIBLE"]).default("FLEXIBLE"),
    photoIds: z.array(z.string().min(1)).max(MAX_PHOTOS_REQUEST).default([]),
  })
  .refine(
    (v) => v.budgetMinPesewas === undefined || v.budgetMaxPesewas === undefined || v.budgetMinPesewas <= v.budgetMaxPesewas,
    { message: "budgetMin must not exceed budgetMax", path: ["budgetMinPesewas"] },
  );

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
