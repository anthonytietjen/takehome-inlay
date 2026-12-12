import { expect, test, type Page } from "@playwright/test";

const SIGNAL = "rgb(232, 163, 61)";

const capsule = (page: Page) => page.getByRole("banner").getByRole("status", { name: "Sync" });

async function layThought(page: Page) {
  const ground = (await page.getByTestId("canvas-ground").boundingBox())!;
  await page.mouse.click(ground.x + ground.width - 120, ground.y + 140, { button: "right" });
  await page.getByRole("menuitem", { name: "Thought tile" }).click();
}

test.describe("sync capsule", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("article", { name: "Act I: Beats" })).toBeVisible();
  });

  test("reads Synced to cloud at rest", async ({ page }) => {
    await expect(capsule(page)).toHaveText("Synced to cloud");
    await expect(capsule(page)).toHaveAttribute("data-state", "synced");
  });

  test("reads Saving edits… while the api confirms a laid tile", async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/inlays/*/tiles", async (route) => {
      await held;
      await route.continue();
    });
    await layThought(page);
    await expect(capsule(page)).toHaveText("Saving edits…");
    release();
    await expect(page.getByRole("article", { name: "Untitled note" })).toHaveAttribute(
      "data-tile-id",
      /^new-/,
    );
    await expect(capsule(page)).toHaveText("Synced to cloud");
  });

  test("reads Offline · Saved in amber while offline, and comes back", async ({
    page,
    context,
  }) => {
    await context.setOffline(true);
    await expect(capsule(page)).toHaveText("Offline · Saved");
    await expect(capsule(page)).toHaveAttribute("data-state", "offline");
    expect(await capsule(page).evaluate((el) => getComputedStyle(el).color)).toBe(SIGNAL);
    await context.setOffline(false);
    await expect(capsule(page)).toHaveText("Synced to cloud");
  });

  test("shows on phones only when it has something to say", async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(capsule(page)).toBeHidden();
    await context.setOffline(true);
    await expect(capsule(page)).toBeVisible();
    await context.setOffline(false);
    await expect(capsule(page)).toBeHidden();
  });
});
