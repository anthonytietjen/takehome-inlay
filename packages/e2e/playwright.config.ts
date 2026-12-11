import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

// Local secrets (e.g. VERCEL_AUTOMATION_BYPASS_SECRET) live in packages/e2e/.env, which git ignores.
if (existsSync(".env")) process.loadEnvFile(".env");

const isCI = !!process.env.CI;

/**
 * Set E2E_BASE_URL to test a deployed site (e.g. a Vercel preview) instead of localhost.
 * The client and api share that origin, so no local servers are started.
 */
const deployedUrl = process.env.E2E_BASE_URL;

/** Lets tests through Vercel's deployment protection on preview URLs, when set. */
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

/**
 * End-to-end tests run a real browser against the real client and api.
 * Locally, Playwright starts both dev servers (or reuses ones already running).
 */
export default defineConfig({
  testDir: "./tests",
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? "github" : "list",
  use: {
    baseURL: deployedUrl ?? "http://localhost:5173",
    extraHTTPHeaders: bypassSecret ? { "x-vercel-protection-bypass": bypassSecret } : undefined,
    trace: "on-first-retry",
  },
  // Uses the Google Chrome installed on the machine (macOS, Windows or Linux x64),
  // so no separate browser download is needed.
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: deployedUrl
    ? undefined
    : [
        {
          command: "npm run dev -w @inlay/api",
          cwd: "../..",
          url: "http://localhost:3000/api/health",
          reuseExistingServer: !isCI,
          env: { LOG_LEVEL: "warn", MOCK_LATENCY_MS: "0", RATE_LIMIT_ENABLED: "false" },
        },
        {
          command: "npm run dev -w @inlay/client",
          cwd: "../..",
          url: "http://localhost:5173",
          reuseExistingServer: !isCI,
        },
      ],
});
