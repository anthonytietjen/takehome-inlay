import { expect, test, type Page } from "@playwright/test";

const pins = (page: Page) => page.getByRole("button", { name: /^Comment by/ });
const thread = (page: Page) => page.getByRole("dialog", { name: /comment/i });
const toast = (page: Page) => page.getByRole("status").and(page.locator(".toast"));

/** Right-clicks empty canvas near the top right and picks the Comment petal. */
async function layComment(page: Page) {
  const ground = (await page.getByTestId("canvas-ground").boundingBox())!;
  await page.mouse.click(ground.x + ground.width - 200, ground.y + 140, { button: "right" });
  await page.getByRole("menuitem", { name: "Comment" }).click();
}

test.describe("comments", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("article", { name: /Fails once/ })).toBeVisible();
  });

  test("the seeded thread opens from its pin, as in the design", async ({ page }) => {
    await expect(pins(page)).toHaveCount(1);
    await pins(page).click();
    const card = thread(page);
    await expect(card).toBeVisible();
    await expect(card).toContainText("Jordan");
    await expect(card).toContainText(/ago|just now/i);
    await expect(card).toContainText("The lamp is doing all the work here");
    await expect(card.locator(".mention")).toHaveText("@mara");
    await expect(card.getByRole("textbox", { name: "Reply" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(thread(page)).toHaveCount(0);
    await expect(pins(page)).toBeFocused();
  });

  test("the Comment petal drops a pin and opens the card to write the first message", async ({
    page,
  }) => {
    await layComment(page);
    const card = thread(page);
    const box = card.getByRole("textbox", { name: "Comment" });
    await expect(box).toBeFocused();
    await box.fill("Push the mist back here too");
    await page.keyboard.press("Enter");
    await expect(card).toContainText("You");
    await expect(card).toContainText("Push the mist back here too");
    await expect(card.getByRole("textbox", { name: "Reply" })).toBeVisible();
    await expect(pins(page)).toHaveCount(2);
  });

  test("Esc on an empty new comment drops it", async ({ page }) => {
    await layComment(page);
    await page.keyboard.press("Escape");
    await expect(thread(page)).toHaveCount(0);
    await expect(pins(page)).toHaveCount(1);
  });

  test("a reply joins the thread and survives a reload", async ({ page }) => {
    await pins(page).click();
    await thread(page).getByRole("textbox", { name: "Reply" }).fill("On it, pulling it to 60%");
    await page.keyboard.press("Enter");
    await expect(thread(page).locator(".comment-message")).toHaveCount(2);
    await page.reload();
    await pins(page).click();
    await expect(thread(page)).toContainText("On it, pulling it to 60%");
  });

  test("the check resolves a thread, with Undo", async ({ page }) => {
    await pins(page).click();
    await thread(page).getByRole("button", { name: "Resolve" }).click();
    await expect(pins(page)).toHaveCount(0);
    await expect(toast(page)).toContainText("Resolved");
    await toast(page).getByRole("button", { name: "Undo" }).click();
    await expect(pins(page)).toHaveCount(1);
  });

  test("⌘Z takes back a new comment, and Reset scene restores the seeded one", async ({ page }) => {
    await layComment(page);
    await page.keyboard.type("A new note");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(pins(page)).toHaveCount(2);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(pins(page)).toHaveCount(1);

    await pins(page).click();
    await thread(page).getByRole("button", { name: "Resolve" }).click();
    await expect(pins(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Reset scene" }).click();
    await expect(pins(page)).toHaveCount(1);
  });

  test("a pin opens from the keyboard", async ({ page }) => {
    await pins(page).focus();
    await page.keyboard.press("Enter");
    await expect(thread(page).getByRole("textbox", { name: "Reply" })).toBeFocused();
  });
});
