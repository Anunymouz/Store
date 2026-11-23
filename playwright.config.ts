import { defineConfig } from "@playwright/test";
import { loadEnvFile } from "node:process";

try {
  loadEnvFile(".env");
} catch {
  // .env is optional
}

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: {
    baseURL: `http://localhost:${PORT}`,
    // The first-visit splash would cover every page; only the splash tests clear this flag.
    storageState: {
      cookies: [],
      origins: [{ origin: `http://localhost:${PORT}`, localStorage: [{ name: "nd_seen_splash", value: "1" }] }],
    },
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  webServer: {
    command: `pnpm exec prisma migrate deploy && pnpm exec prisma db seed && pnpm exec next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? "",
      OTP_TEST_MODE: "1",
      // Each e2e browser context sends its own x-forwarded-for (e2e/helpers/auth.ts freshIp); trust one hop.
      TRUSTED_PROXY_HOPS: "1",
    },
  },
});
