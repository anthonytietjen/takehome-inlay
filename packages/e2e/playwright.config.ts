import { defineConfig, devices } from "@playwright/test";

const isCI = !!process.env.CI;

/**
 * End-to-end tests run a real browser against the real client and api.
 * Playwright starts both dev servers (or reuses ones already running locally).
 */
export default defineConfig({
  testDir: "./tests",
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? "github" : "list",
  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
  },
  // Uses the Google Chrome installed on the machine (macOS, Windows or Linux x64),
  // so no separate browser download is needed.
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: [
    {
      command: "npm run dev -w @inlay/api",
      cwd: "../..",
      url: "http://localhost:3000/api/health",
      reuseExistingServer: !isCI,
      env: { LOG_LEVEL: "warn" },
    },
    {
      command: "npm run dev -w @inlay/client",
      cwd: "../..",
      url: "http://localhost:5173",
      reuseExistingServer: !isCI,
    },
  ],
});
