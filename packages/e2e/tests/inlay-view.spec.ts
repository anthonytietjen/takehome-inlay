import { expect, test } from "@playwright/test";

const INLAY_API = "**/api/inlays/descent";

test.describe("inlay view", () => {
  test("loads the seeded inlay with its cluster and all four tile kinds", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Descent: concept board" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Act I: The Descent" })).toBeVisible();

    for (const [title, kind] of [
      ["Act I: Beats", "Thought tile"],
      ["EXT. Shaft Mouth: Dusk", "Image tile"],
      ["Sodium & stone", "Mood tile"],
      ["Cluster Deck: Act I grade", "Deck tile"],
    ]) {
      const tile = page.getByRole("article", { name: title });
      await expect(tile).toBeVisible();
      await expect(tile).toHaveAttribute("aria-roledescription", kind);
    }
  });

  test("shows the floating failure demo tile outside the cluster", async ({ page }) => {
    await page.goto("/");
    const tile = page.getByRole("article", {
      name: "Chamber: plate 02 (fails once, retry works)",
    });
    await expect(tile).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Act I: The Descent" }).getByRole("article", {
        name: "Chamber: plate 02 (fails once, retry works)",
      }),
    ).toHaveCount(0);
  });

  test("shows a loading state while the inlay loads", async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(INLAY_API, async (route) => {
      await held;
      await route.continue();
    });

    await page.goto("/");
    await expect(page.getByRole("status")).toHaveText(/Loading inlay/);
    release();
    await expect(page.getByRole("heading", { name: "Descent: concept board" })).toBeVisible();
  });

  test("shows the api error and recovers on retry", async ({ page }) => {
    await page.route(INLAY_API, (route) =>
      route.fulfill({
        status: 500,
        json: {
          error: { code: "INTERNAL_ERROR", message: "Something went wrong", requestId: "req-42" },
        },
      }),
    );

    await page.goto("/");
    const alert = page.getByRole("alert");
    await expect(alert).toContainText("Something went wrong");
    await expect(alert).toContainText("req-42");

    await page.unroute(INLAY_API);
    await alert.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByRole("heading", { name: "Descent: concept board" })).toBeVisible();
  });
});
