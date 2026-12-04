import { defineConfig, devices } from "@playwright/test"

const withDatabase = process.env.STUDENTPG_TEST_WITH_DATABASE === "1"
const port = withDatabase ? 3311 : 3310
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: withDatabase ? "**/workflow.spec.ts" : "**/discovery.spec.ts",
  timeout: withDatabase ? 300_000 : 120_000,
  expect: { timeout: withDatabase ? 60_000 : 15_000 },
  fullyParallel: !withDatabase,
  workers: 1,
  use: {
    ...devices["Desktop Chrome"], baseURL, trace: withDatabase ? "off" : "retain-on-failure",
    actionTimeout: 25_000,
    navigationTimeout: 110_000,
    launchOptions: process.env.STUDENTPG_TEST_CHROMIUM ? { executablePath: process.env.STUDENTPG_TEST_CHROMIUM } : {},
  },
  webServer: {
    command: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: baseURL, timeout: 120_000,
    env: withDatabase ? {} : { DATABASE_URL: "", STUDENTPG_ALLOW_DEMO: "1" },
  },
})
