import { expect, test, type Page } from "@playwright/test";

const CHAMBER = "Chamber: plate 02 (fails once, retry works)";
const DECK = "Cluster Deck: Act I grade";

const tile = (page: Page, name: string) => page.getByRole("article", { name });

async function layThought(page: Page) {
  const ground = (await page.getByTestId("canvas-ground").boundingBox())!;
  await page.mouse.click(ground.x + ground.width - 120, ground.y + 140, { button: "right" });
  await page.getByRole("menuitem", { name: "Thought tile" }).click();
  await expect(tile(page, "Untitled note")).toHaveAttribute("data-tile-id", /^new-/);
}

test.describe("delete and undo", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, CHAMBER)).toBeVisible();
  });

  test("Delete removes the focused tile; ⌘Z brings it back and ⇧⌘Z removes it again", async ({
    page,
  }) => {
    await tile(page, CHAMBER).focus();
    await page.keyboard.press("Delete");
    await expect(tile(page, CHAMBER)).toHaveCount(0);
    await expect(page.getByRole("status").and(page.locator(".toast"))).toContainText(
      `Deleted ${CHAMBER}`,
    );

    await page.keyboard.press("ControlOrMeta+z");
    await expect(tile(page, CHAMBER)).toBeVisible();
    await expect(tile(page, CHAMBER)).toBeFocused();

    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(tile(page, CHAMBER)).toHaveCount(0);
  });

  test("Backspace deletes too, and the toast's Undo restores", async ({ page }) => {
    await tile(page, DECK).focus();
    await page.keyboard.press("Backspace");
    await expect(tile(page, DECK)).toHaveCount(0);
    await page
      .getByRole("status")
      .and(page.locator(".toast"))
      .getByRole("button", { name: "Undo" })
      .click();
    await expect(tile(page, DECK)).toBeVisible();
  });

  test("Delete inside a tile's controls leaves the tile alone", async ({ page }) => {
    await page.getByRole("slider", { name: "Density" }).focus();
    await page.keyboard.press("Delete");
    await page.keyboard.press("Backspace");
    await expect(tile(page, DECK)).toBeVisible();
  });

  test("⌘Z undoes laying a tile, and ⇧⌘Z lays it again", async ({ page }) => {
    await layThought(page);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(tile(page, "Untitled note")).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(tile(page, "Untitled note")).toBeVisible();
  });

  test("a deleted tile stays deleted after a reload, and Reset scene brings it back", async ({
    page,
  }) => {
    await tile(page, CHAMBER).focus();
    await page.keyboard.press("Delete");
    await expect(tile(page, CHAMBER)).toHaveCount(0);
    await page.reload();
    await expect(tile(page, DECK)).toBeVisible();
    await expect(tile(page, CHAMBER)).toHaveCount(0);

    await page.getByRole("button", { name: "Reset scene" }).click();
    await expect(tile(page, CHAMBER)).toBeVisible();
  });

  test("deleting the last tile of a cluster's row keeps the rest, and focus moves on", async ({
    page,
  }) => {
    await tile(page, DECK).focus();
    await page.keyboard.press("Delete");
    await expect(page.getByTestId("cluster-label")).toContainText("4 tiles");
    await expect(page.locator(".tile:focus")).toHaveCount(1);
  });
});
