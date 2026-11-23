import { expect, type BrowserContext, type Page } from "@playwright/test";

/** Drives the auth card (email + password + the test code 000000) for e2e specs. */

export const PASSWORD = "needam e2e passphrase";
export const TEST_CODE = "000000";

export const newEmail = (who = "user") => `${who}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}@example.com`;

/**
 * The server rate-limits code sends and password tries per client IP (the e2e server trusts one x-forwarded-for hop: TRUSTED_PROXY_HOPS=1). Every
 * e2e browser shares one real IP, so each context gets its own made-up one; per-email limits still apply.
 */
export async function freshIp(context: BrowserContext): Promise<void> {
  const octet = () => Math.floor(1 + Math.random() * 254);
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.${octet()}.${octet()}.${octet()}` });
}

/** The open auth card. */
export const authCard = (page: Page) => page.getByRole("dialog").filter({ has: page.locator("#auth-title") });

/** Waits until the card is a live modal (hydrated), so typing is not lost to a late redirect or hydration. */
export async function cardReady(page: Page): Promise<void> {
  await page.waitForFunction(() => document.querySelector("dialog.auth-card")?.matches(":modal") === true);
}

const ROLE_TILE = { BUYER: "I want to buy", SELLER: "I sell", IMPORTER: "I import in bulk" } as const;
export type SignUpRole = keyof typeof ROLE_TILE;

/** `path` with the card opened on `step`, keeping the path's own query. */
export function withCard(path: string, step: "signin" | "signup", next?: string): string {
  const url = new URL(path, "http://x");
  url.searchParams.set("auth", step);
  if (next) url.searchParams.set("next", next);
  return url.pathname + url.search;
}

/**
 * Creates an account through the card. Opens it on `from` (default home) unless `open: false` says it is
 * already showing. Buyers stay on the page; sellers and importers land on /seller/coverage.
 */
export async function signUp(
  page: Page,
  opts: { role: SignUpRole; email?: string; name?: string; password?: string; from?: string; open?: boolean },
): Promise<{ email: string; password: string }> {
  const email = opts.email ?? newEmail(opts.role.toLowerCase());
  const password = opts.password ?? PASSWORD;
  await freshIp(page.context());
  if (opts.open !== false) await page.goto(withCard(opts.from ?? "/", "signup"));
  await cardReady(page);
  const card = authCard(page);
  await card.getByRole("link", { name: "Create account" }).click();
  await card.getByText(ROLE_TILE[opts.role], { exact: true }).click();
  await card.getByLabel("Email").fill(email);
  await card.getByLabel("Create a password").fill(password);
  await card.getByRole("button", { name: "Continue" }).click();
  await expect(card.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await card.getByLabel("6-digit code").fill(TEST_CODE);
  await card.getByLabel("Your name").fill(opts.name ?? (opts.role === "BUYER" ? "Ama Buyer" : "Esi Seller"));
  await card.getByRole("button", { name: "Verify and continue" }).click();
  await expect(authCard(page)).toHaveCount(0);
  if (opts.role !== "BUYER") await expect(page).toHaveURL(/\/seller\/coverage$/);
  return { email, password };
}

/**
 * Signs in through the card (opened on `from`, default home, unless `open: false`). Enters the code when
 * this browser is not trusted yet. Returns whether a code was asked for.
 */
export async function signIn(
  page: Page,
  email: string,
  password: string = PASSWORD,
  opts: { from?: string; open?: boolean } = {},
): Promise<{ codeAsked: boolean }> {
  await freshIp(page.context());
  if (opts.open !== false) await page.goto(withCard(opts.from ?? "/", "signin"));
  await cardReady(page);
  const card = authCard(page);
  await card.getByLabel("Email").fill(email);
  await card.getByLabel("Password", { exact: true }).fill(password);
  await card.getByRole("button", { name: "Sign in", exact: true }).click();
  const code = card.getByRole("heading", { name: "Check your email" });
  await expect(code.or(page.locator("body:not(:has(dialog.auth-card))"))).toBeVisible();
  const codeAsked = await code.isVisible();
  if (codeAsked) {
    await card.getByLabel("6-digit code").fill(TEST_CODE);
    await card.getByRole("button", { name: "Verify and sign in" }).click();
  }
  await expect(authCard(page)).toHaveCount(0);
  return { codeAsked };
}
