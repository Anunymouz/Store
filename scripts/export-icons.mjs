// Rasterizes brand/needam-app-icon.svg into public/icons/*.png with Playwright's Chromium.
// Usage: PW_CHROMIUM_PATH=/path/to/chrome node scripts/export-icons.mjs
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";

const svg = readFileSync("brand/needam-app-icon.svg", "utf8");
// Maskable: full-bleed square (the platform applies its own mask); the mark already sits inside the 80% safe zone.
const maskable = svg.replace(' rx="112"', "");
const jobs = [
  ["icon-192.png", 192, svg, true],
  ["icon-512.png", 512, svg, true],
  ["icon-maskable-512.png", 512, maskable, false],
];

mkdirSync("public/icons", { recursive: true });
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
for (const [file, size, source, transparent] of jobs) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${source}`,
  );
  await page.screenshot({ path: `public/icons/${file}`, omitBackground: transparent });
  await page.close();
}
await browser.close();
