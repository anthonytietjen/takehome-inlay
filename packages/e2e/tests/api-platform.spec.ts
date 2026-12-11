import { expect, test } from "@playwright/test";
import { apiUrl } from "./apiUrl";

test.describe("api on its host platform", () => {
  test("answers HEAD requests, as uptime monitors use them", async ({ request }) => {
    const res = await request.head(`${apiUrl}/api/health`);
    expect(res.status()).toBe(200);
  });

  test("reports the remaining rate limit when limiting is on", async ({ request }) => {
    // Local E2E servers turn rate limiting off; deployed sites have it on.
    test.skip(!process.env.E2E_BASE_URL, "rate limiting is off in local E2E runs");
    const res = await request.get(`${apiUrl}/api/health`);
    expect(Number(res.headers()["ratelimit-remaining"])).toBeGreaterThanOrEqual(0);
  });
});
