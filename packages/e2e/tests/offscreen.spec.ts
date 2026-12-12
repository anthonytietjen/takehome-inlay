import { expect, test, type Page } from "@playwright/test";

const CLUSTER = "Act I: The Descent";
const marker = (page: Page) =>
  page.getByRole("button", { name: new RegExp(`^${CLUSTER}, \\d+px`) });
const ground = (page: Page) => page.getByRole("region", { name: /^Canvas/ });

test.describe("off-screen markers", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("article").first()).toBeVisible();
  });

  test("a cluster out of view gets an edge marker that flies back to it", async ({ page }) => {
    await expect(marker(page)).toHaveCount(0);
    const cluster = page.locator("[data-cluster-id]").first();
    await ground(page).focus();
    for (let i = 0; i < 10; i++) await page.keyboard.press("Shift+ArrowRight");
    await expect(cluster).not.toBeInViewport();
    await expect(marker(page)).toBeVisible();
    // The view moved right, so the cluster is west: the marker sits on the left edge.
    await expect(marker(page)).toContainText(/\d+px west/i);
    await expect(marker(page)).toContainText(CLUSTER);
    expect((await marker(page).boundingBox())!.x).toBeLessThan(60);
    await marker(page).click();
    await expect(cluster).toBeInViewport({ ratio: 0.9 });
    await expect(marker(page)).toHaveCount(0);
  });

  test("a cluster above the view gets a compact marker at the top", async ({ page }) => {
    await ground(page).focus();
    for (let i = 0; i < 10; i++) await page.keyboard.press("Shift+ArrowDown");
    await expect(marker(page)).toBeVisible();
    await expect(marker(page)).toContainText(/\d+px/i);
    await expect(marker(page)).toHaveAttribute("data-side", "north");
    const box = (await marker(page).boundingBox())!;
    expect(box.y).toBeLessThan(140);
  });
});
