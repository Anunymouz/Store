import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PriceTag } from "@/components/ui/PriceTag";
import { Board } from "@/components/ui/Board";
import { Button } from "@/components/ui/Button";
import { Button as LegacyButton } from "@/components/Button";
import { Input } from "@/components/ui/Input";
import { Tabs } from "@/components/ui/Tabs";
import { Sheet } from "@/components/ui/Sheet";
import { ChoiceChip } from "@/components/ui/ChoiceChip";
import { Notice } from "@/components/ui/Notice";
import { Avatar, initials } from "@/components/ui/Avatar";
import { StickyAction } from "@/components/StickyAction";
import { BottomNav } from "@/components/BottomNav";

describe("PriceTag", () => {
  it("formats GH₵ and uses the card size class (24px)", () => {
    const html = renderToStaticMarkup(<PriceTag pesewas={320000} size="card" />);
    expect(html).toContain("GH₵3,200");
    expect(html).toContain("text-[24px]");
    expect(html).toContain("font-display");
  });
  it("phone is 21px and page is 36px", () => {
    expect(renderToStaticMarkup(<PriceTag pesewas={450000} size="phone" />)).toContain("text-[21px]");
    expect(renderToStaticMarkup(<PriceTag pesewas={450000} size="page" />)).toContain("text-[36px]");
  });
  it("responsive is 21px, then 24px from md", () => {
    const html = renderToStaticMarkup(<PriceTag pesewas={450000} size="responsive" />);
    expect(html).toContain("text-[21px]");
    expect(html).toContain("md:text-[24px]");
  });
});

describe("Notice", () => {
  it("alert is assertive by default", () => {
    expect(renderToStaticMarkup(<Notice tone="alert">x</Notice>)).toContain('role="alert"');
  });
  it("a polite alert keeps the amber look but is announced as a status", () => {
    const html = renderToStaticMarkup(<Notice tone="alert" polite>x</Notice>);
    expect(html).toContain('role="status"');
    expect(html).toContain("bg-amber-tint");
  });
});

describe("Avatar", () => {
  it("takes up to two initials from the name", () => {
    expect(initials("Kofi Buyer")).toBe("KB");
    expect(initials("  esi  ")).toBe("E");
    expect(initials("Ama Serwaa Mensah")).toBe("AS");
    expect(initials("")).toBe("?");
  });
  it("is decorative: the name is always shown next to it", () => {
    const html = renderToStaticMarkup(<Avatar name="Kofi Buyer" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(">KB<");
  });
});

describe("Button danger", () => {
  it("has a solid and an outline danger look", () => {
    expect(renderToStaticMarkup(<Button variant="danger">x</Button>)).toContain("bg-danger");
    expect(renderToStaticMarkup(<Button variant="danger-outline">x</Button>)).toContain("border-danger");
  });
});

describe("bottom bar height", () => {
  it("BottomNav and StickyAction share the --bottom-nav-h variable", () => {
    expect(renderToStaticMarkup(<StickyAction>x</StickyAction>)).toContain("var(--bottom-nav-h)");
    expect(renderToStaticMarkup(<BottomNav />)).toContain("var(--bottom-nav-h)");
    const css = readFileSync(path.resolve(__dirname, "../../src/app/globals.css"), "utf8");
    expect(css).toMatch(/--bottom-nav-h:\s*\d+px/);
  });
});

describe("Board", () => {
  const html = renderToStaticMarkup(
    <Board kind="Retail" where="Osu, Greater Accra" title="Need a used laptop" budget="Up to GH₵3,000" offers={3} href="/requests/abc" />,
  );
  it("renders title, kind, place, budget, offers and link", () => {
    expect(html).toContain("Need a used laptop");
    expect(html).toContain("Retail · Osu, Greater Accra");
    expect(html).toContain("Up to GH₵3,000");
    expect(html).toContain("3 offers");
    expect(html).toContain('href="/requests/abc"');
  });
  it("never renders phone or buyer fields", () => {
    expect(html).not.toMatch(/phone|tel:|buyer|\+233|whatsapp/i);
  });
  it("uses AA-safe kind and secondary colours", () => {
    expect(html).toContain("text-board-kind");
    expect(html).toContain("text-board-sub");
    expect(html).toContain("on-dark");
  });
  it("singular offer", () => {
    expect(renderToStaticMarkup(<Board kind="Retail" where="x" title="t" budget={null} offers={1} href="/r" />)).toContain("1 offer<");
  });
});

describe("Board hero", () => {
  const html = renderToStaticMarkup(
    <Board kind="Wholesale" where="Kumasi, Ashanti" title="Bags of rice" budget="Up to GH₵9,000" offers={0} status="Closed" />,
  );
  it("without href it is the page hero: no link, the title is the h1", () => {
    expect(html).not.toContain("<a");
    expect(html).toMatch(/<h1[^>]*>Bags of rice<\/h1>/);
    expect(html).toContain("data-board");
    expect(html).toContain("Wholesale · Kumasi, Ashanti");
    expect(html).toContain("Closed");
    expect(html).toContain("0 offers");
  });
  it("a link board is marked data-board too and keeps its title out of headings", () => {
    const link = renderToStaticMarkup(<Board kind="Retail" where="x" title="t" budget={null} offers={2} href="/r" />);
    expect(link).toContain("data-board");
    expect(link).not.toContain("<h1");
  });
});

describe("ChoiceChip", () => {
  it("is a real input inside its label, covering the 44px pill so taps land on it", () => {
    const html = renderToStaticMarkup(<ChoiceChip type="radio" name="kind" value="RETAIL" label="Retail" defaultChecked />);
    expect(html).toMatch(/^<label[^>]*min-h-11[^>]*rounded-pill/);
    expect(html).toMatch(/<input[^>]*type="radio"[^>]*name="kind"/);
    expect(html).toContain("absolute inset-0");
    expect(html).toContain("Retail");
  });
  it("adds hidden words to the name without showing them", () => {
    const html = renderToStaticMarkup(<ChoiceChip type="checkbox" name="bulk" value="c1" label="Furniture" srSuffix="wholesale" />);
    expect(html).toContain('<span class="sr-only"> wholesale</span>');
  });
});

describe("Button", () => {
  it("has a 44px minimum height at every size", () => {
    expect(renderToStaticMarkup(<Button>Go</Button>)).toContain("min-h-[44px]");
    expect(renderToStaticMarkup(<Button size="lg">Go</Button>)).toContain("min-h-[52px]");
  });
  it("supports every variant", () => {
    for (const v of ["primary", "amber", "ink", "ghost", "outline"] as const) {
      expect(renderToStaticMarkup(<Button variant={v}>x</Button>)).toContain("<button");
    }
  });
  it("legacy ghost keeps its border (maps to outline)", () => {
    expect(renderToStaticMarkup(<LegacyButton variant="ghost">x</LegacyButton>)).toContain("border-teal");
  });
  it("legacy accent maps to amber", () => {
    expect(renderToStaticMarkup(<LegacyButton variant="accent">x</LegacyButton>)).toContain("bg-amber");
  });
});

describe("Input, Tabs, Sheet", () => {
  it("Input links label, hint and error", () => {
    const html = renderToStaticMarkup(<Input id="e" label="Email" error="Enter an email" />);
    expect(html).toContain('for="e"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="e-error"');
  });
  it("field borders use the 3:1 field token, not the divider line", () => {
    const html = renderToStaticMarkup(<Input id="e" label="Email" />);
    expect(html).toContain("border-field");
    expect(html).not.toContain("border-line");
  });
  it("Tabs marks the active tab", () => {
    const html = renderToStaticMarkup(
      <Tabs label="Categories" active="a" items={[{ id: "a", label: "A", href: "/a" }, { id: "b", label: "B", href: "/b" }]} />,
    );
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });
  it("Sheet renders a labelled dialog with its content", () => {
    const html = renderToStaticMarkup(<Sheet trigger="Filters" title="Filters"><p>body</p></Sheet>);
    expect(html).toContain("<dialog");
    expect(html).toContain('aria-label="Filters"');
    expect(html).toContain("body");
  });
});

describe("Splash", () => {
  it("root is on-dark so the focus ring is white on the teal overlay", () => {
    // Splash renders null until its client effect runs, so assert on the source of the root element.
    const src = readFileSync(path.resolve(__dirname, "../../src/components/Splash.tsx"), "utf8");
    expect(src).toMatch(/data-testid="splash"\s+className=\{`on-dark [^`]*bg-teal/);
  });
});
