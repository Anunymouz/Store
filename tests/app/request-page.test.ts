import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { createRequest, getPublicRequest } from "@/lib/requests/service";
import { buildRequestMetadata } from "@/app/requests/[id]/metadata";
import { RequestSummary } from "@/app/requests/[id]/request-summary";
import { resetDb } from "../helpers/db";

let buyerId: string;
let requestId: string;

beforeEach(async () => {
  await resetDb();
  buyerId = (await prisma.user.create({ data: { phone: "+233244123456", name: "Kwame Mensah" } })).id;
  const cat = await prisma.category.findFirstOrThrow({ where: { slug: "furniture" } });
  const town = await prisma.town.findFirstOrThrow({ where: { name: "Kumasi" } });
  const img = await prisma.image.create({ data: { ownerId: buyerId, path: "a/b.jpg", mime: "image/jpeg", bytes: 1 } });
  const r = await createRequest(buyerId, {
    title: "3 seater sofa", categoryId: cat.id, regionId: town.regionId, townId: town.id,
    budgetMaxPesewas: 300000, photoIds: [img.id],
  });
  requestId = r.id;
});

describe("public request page (Review Focus #1: no buyer identity)", () => {
  it("renders the page body and metadata without phone or buyer id", async () => {
    const view = await getPublicRequest(requestId);
    expect(view).not.toBeNull();
    const html = renderToStaticMarkup(createElement(RequestSummary, { request: view!, shareUrl: `http://x/requests/${requestId}` }));
    const meta = JSON.stringify(buildRequestMetadata(view!));

    // Sanity: the render really contains the request.
    expect(html).toContain("3 seater sofa");
    expect(html).toContain("Up to GH₵3,000");
    expect(html).toContain("Kwame");
    expect(meta).toContain("3 seater sofa");

    for (const haystack of [html, meta]) {
      for (const needle of ["0244123456", "244123456", "+233244123456", "%2B233244123456", buyerId]) {
        expect(haystack).not.toContain(needle);
      }
      expect(haystack).not.toContain("Mensah");
    }
  });
});
