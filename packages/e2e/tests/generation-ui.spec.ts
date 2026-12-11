import { expect, test } from "@playwright/test";

// A job takes about 4 seconds, plus mock latency on each poll.
const JOB_TIMEOUT = 20_000;

test.describe("generating an image tile", () => {
  test("goes through Queued and Refining with progress, then rests with the image", async ({
    page,
  }) => {
    await page.goto("/");
    const tile = page.getByRole("article", { name: "EXT. Shaft Mouth: Dusk" });
    await expect(tile.getByRole("img")).toBeVisible();

    await tile.getByRole("button", { name: "Vary" }).click();
    await expect(tile.getByText(/^(Queued|Refining \d+%)$/).first()).toBeVisible();
    await expect(tile.getByText(/^Refining \d+%$/).first()).toBeVisible({ timeout: JOB_TIMEOUT });
    await expect(tile.getByRole("progressbar")).toBeVisible();

    await expect(tile.getByText("Resting", { exact: true })).toBeVisible({ timeout: JOB_TIMEOUT });
    await expect(tile.getByRole("progressbar")).toHaveCount(0);
    await expect(tile.getByRole("img")).toBeVisible();
    await expect(tile.getByRole("button", { name: "Vary" })).toBeVisible();
  });

  test("the Chamber tile fails once with Needs You, and Retry delivers the image", async ({
    page,
  }) => {
    await page.goto("/");
    const tile = page.getByRole("article", {
      name: "Chamber: plate 02 (fails once, retry works)",
    });
    await expect(tile.getByRole("img")).toHaveCount(0);

    await tile.getByRole("button", { name: "Make it" }).click();
    await expect(tile.getByText("Needs you", { exact: true })).toBeVisible({
      timeout: JOB_TIMEOUT,
    });
    await expect(tile).toContainText("Generation timed out");
    await expect(tile).toContainText("Prompt & variation key kept");

    await tile.getByRole("button", { name: "Retry" }).click();
    await expect(tile.getByText("Resting", { exact: true })).toBeVisible({ timeout: JOB_TIMEOUT });
    await expect(tile.getByRole("img")).toBeVisible();
  });

  test("shows the api's message when generation is rate limited", async ({ page }) => {
    await page.route("**/api/tiles/*/generate", (route) =>
      route.fulfill({
        status: 429,
        headers: { "Retry-After": "42" },
        json: {
          error: {
            code: "RATE_LIMITED",
            message: "Too many requests. Try again in 42s.",
            requestId: "req-7",
          },
        },
      }),
    );
    await page.goto("/");
    const tile = page.getByRole("article", { name: "Helmet lamp: CU" });
    await tile.getByRole("button", { name: "Vary" }).click();

    await expect(tile.getByText("Needs you", { exact: true })).toBeVisible();
    await expect(tile).toContainText("Too many requests. Try again in 42s.");
    await expect(tile.getByRole("button", { name: "Retry" })).toBeVisible();
  });
});
