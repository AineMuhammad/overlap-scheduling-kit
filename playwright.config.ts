import { defineConfig, devices } from "@playwright/test";
import { testDatabaseUrl } from "./tests/test-database.ts";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${PORT}`;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  // Specs share one database and one server, so run them in order.
  workers: 1,
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Deterministic labels: every viewer is in New York with US formatting unless a test says otherwise.
    timezoneId: "America/New_York",
    locale: "en-US",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /touch\.spec/ },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], viewport: { width: 375, height: 760 } },
      testMatch: /touch\.spec/,
    },
  ],
  webServer: {
    // CI builds in an earlier step; locally we build first so tests run against fresh code.
    command: isCI ? `npm run start -- --port ${PORT}` : `npm run build && npm run start -- --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !isCI,
    timeout: 300_000,
    env: { DATABASE_URL: testDatabaseUrl(), DATABASE_URL_UNPOOLED: "", APP_URL: "" },
    stdout: "pipe",
  },
});
