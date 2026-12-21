import { fileURLToPath } from "node:url";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const fixtureEnv = fileURLToPath(new URL("./.env.example", import.meta.url));
const testStorage = mkdtempSync(join(tmpdir(), "hidden-chess-e2e-"));
const baseURL = "http://127.0.0.1:8788";

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  use: {
    baseURL,
    screenshot: "only-on-failure",
    storageState: {
      cookies: [],
      origins: [
        {
          origin: baseURL,
          localStorage: [{ name: "maskchess-language", value: "vi" }],
        },
      ],
    },
  },
  workers: 1,
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: { executablePath: process.env.HC_CHROME_EXECUTABLE },
      },
    },
    { name: "webkit", use: devices["Desktop Safari"] },
    { name: "mobile", use: devices["iPhone 13"] },
  ],
  webServer: {
    env: { CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: "false" },
    command: `pnpm db:migrate:local --persist-to "${testStorage}" && pnpm --filter @hidden-chess/api exec wrangler dev --config wrangler.test.jsonc --env-file "${fixtureEnv}" --local --port 8788 --persist-to "${testStorage}"`,
    url: "http://127.0.0.1:8788/api/health",
    timeout: 60000,
  },
});
