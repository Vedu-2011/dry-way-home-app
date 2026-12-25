import { defineConfig } from "@playwright/test";

const port = process.env.SITE_PORT ?? "3150";
const url = process.env.BASE_URL ?? `http://localhost:${port}`;
const blockedPort = process.env.OUTAGE_PORT ?? "3151";
const blocked = `http://localhost:${blockedPort}`;
const outage = /blocked\.spec/;
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  use: { baseURL: url },
  projects: [
    { name: "phone", testIgnore: outage, use: { viewport: { width: 375, height: 812 }, hasTouch: true } },
    { name: "desktop", testIgnore: outage, use: { viewport: { width: 1440, height: 900 } } },
    // Only on this computer: a second copy of the site that can reach no outside server.
    ...(process.env.BASE_URL ? [] : [{ name: "outage", testMatch: outage, use: { baseURL: blocked, viewport: { width: 375, height: 812 } } }]),
  ],
  ...(process.env.BASE_URL
    ? {}
    : {
        webServer: [
          { command: `npx next start -p ${port}`, url, reuseExistingServer: true },
          { command: `npx next start -p ${blockedPort}`, url: blocked, env: { NODE_OPTIONS: "--import ./tests/e2e/block-maps.mjs" }, reuseExistingServer: false },
        ],
      }),
});
