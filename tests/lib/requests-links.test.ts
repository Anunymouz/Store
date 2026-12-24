import { describe, expect, it } from "vitest";
import { budgetLine, budgetPesewas, newRequestHref, parseRequestDraft, whatsappShareHref } from "@/lib/requests/links";
import { isPlainBrowse, parseBrowseParams } from "@/lib/browse-params";

describe("newRequestHref", () => {
  it("leaves out empty parts", () => {
    expect(newRequestHref()).toBe("/requests/new");
    expect(newRequestHref({ title: "  ", budget: "", region: undefined })).toBe("/requests/new");
  });
  it("round-trips through parseRequestDraft", () => {
    const draft = { title: "Bed & 50% off?", budget: "3k", region: "greater-accra" };
    const sp = Object.fromEntries(new URL(newRequestHref(draft), "http://x").searchParams);
    expect(parseRequestDraft(sp)).toEqual(draft);
  });
});

describe("parseRequestDraft", () => {
  it("drops what it can't use", () => {
    expect(parseRequestDraft({ title: ["a", "b"], budget: "-5", region: "../x" })).toEqual({});
    expect(parseRequestDraft({ budget: "0" }).budget).toBeUndefined();
  });
  it("cuts a long title to what the form accepts", () => {
    expect(parseRequestDraft({ title: "x".repeat(300) }).title).toHaveLength(120);
  });
});

describe("budget line", () => {
  it("reads what people type and ignores the rest", () => {
    expect(budgetLine("3k")).toBe("Up to GH₵3,000");
    for (const bad of ["", "0", "lots", "99999999999"]) expect(budgetPesewas(bad), bad).toBeNull();
  });
});

it("whatsappShareHref encodes the title and link", () => {
  expect(whatsappShareHref("Bed & sofa", "https://n.test/requests/1")).toBe("https://wa.me/?text=Bed%20%26%20sofa%20https%3A%2F%2Fn.test%2Frequests%2F1");
});

it("isPlainBrowse is true only with nothing in force", () => {
  expect(isPlainBrowse(parseBrowseParams({}))).toBe(true);
  expect(isPlainBrowse(parseBrowseParams({ auth: "signin", max: "junk" }))).toBe(true);
  for (const sp of [{ q: "sofa" }, { category: "c1" }, { region: "volta" }, { max: "500" }, { page: "2" }]) {
    expect(isPlainBrowse(parseBrowseParams(sp)), JSON.stringify(sp)).toBe(false);
  }
});
