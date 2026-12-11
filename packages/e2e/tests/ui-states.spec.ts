import { expect, test } from "@playwright/test";

test.describe("ui states", () => {
  test("shows a skeleton canvas while the inlay loads", async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    await page.route("**/api/inlays/**", async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/");

    const skeleton = page.getByTestId("canvas-skeleton");
    await expect(skeleton).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("Loading inlay…");
    await expect(page.getByRole("banner").getByText("Inlay", { exact: true })).toBeVisible();
    expect(await skeleton.locator(".skeleton-tile").count()).toBeGreaterThan(3);

    release();
    await expect(page.getByRole("group", { name: "Act I: The Descent" })).toBeVisible();
    await expect(skeleton).toHaveCount(0);
  });

  test("shows the first-run empty state for an inlay with no tiles", async ({ page }) => {
    await page.goto("/?inlay=first-run");
    await expect(page.getByRole("heading", { name: "Lay your first inlay" })).toBeVisible();
    const size = await page
      .getByRole("heading", { name: "Lay your first inlay" })
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(40);
    await expect(page.getByText(/Drop an image, a thought or a prompt/)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Untitled inlay");
    await expect(page.getByTestId("canvas-ground")).toBeVisible();
  });

  test("shows a not-found state for an unknown inlay", async ({ page }) => {
    await page.goto("/?inlay=no-such-inlay");
    const alert = page.getByRole("alert");
    await expect(alert.getByRole("heading", { name: "Inlay not found" })).toBeVisible();
    await expect(alert.getByRole("link", { name: "Open the Descent board" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  test("shows the error dialog with its cause and request id, and Retry recovers", async ({
    page,
  }) => {
    let fail = true;
    await page.route("**/api/inlays/**", (route) =>
      fail
        ? route.fulfill({
            status: 503,
            json: {
              error: {
                code: "UNAVAILABLE",
                message: "The board store is down.",
                requestId: "r-42",
              },
            },
          })
        : route.continue(),
    );
    await page.goto("/");
    const alert = page.getByRole("alert");
    await expect(alert.getByRole("heading", { name: "Couldn't load this inlay" })).toBeVisible();
    await expect(alert).toContainText("The board store is down.");
    await expect(alert).toContainText("Request r-42");
    await expect(alert.getByText("Needs you")).toHaveCSS("color", "rgb(232, 163, 61)");

    fail = false;
    await alert.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByRole("group", { name: "Act I: The Descent" })).toBeVisible();
  });

  test("turns motion off for reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    await page.route("**/api/inlays/**", async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/");
    const tile = page.getByTestId("canvas-skeleton").locator(".skeleton-tile").first();
    await expect(tile).toBeVisible();
    expect(
      await tile.evaluate((el) =>
        getComputedStyle(el, "::after").getPropertyValue("animation-name"),
      ),
    ).toBe("none");
    release();
  });
});
