import { defineConfig } from "@playwright/test";
const baseURL = "http://localhost:5173";

// Run against pnpm dev so these checks cover the Vite proxy as well as Wrangler.
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "online.spec.ts",
  grep: /Ghép nhanh/,
  workers: 1,
  use: {
    baseURL,
    storageState: {
      cookies: [],
      origins: [
        {
          origin: baseURL,
          localStorage: [{ name: "maskchess-language", value: "vi" }],
        },
      ],
    },
    launchOptions: { executablePath: process.env.HC_CHROME_EXECUTABLE },
  },
});
