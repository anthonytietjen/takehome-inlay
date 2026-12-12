import { expect, test, type Page } from "@playwright/test";

const BEATS = "Act I: Beats";
const SHAFT = "EXT. Shaft Mouth: Dusk";
const SODIUM = "Sodium & stone";
const HELMET = "Helmet lamp: CU";
const DECK = "Cluster Deck: Act I grade";
const CHAMBER = "Chamber: plate 02 (fails once, retry works)";

const tile = (page: Page, name: string) => page.getByRole("article", { name });
const focusedTileName = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    return el?.matches(".tile") ? el.getAttribute("aria-label") : null;
  });

test.describe("keyboard", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, BEATS)).toBeVisible();
  });

  test("Tab goes to the header's Search, the canvas, the tiles in reading order, then the readout", async ({
    page,
  }) => {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("banner").getByRole("button", { name: /Search/ })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("canvas-ground")).toBeFocused();

    const tiles: string[] = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      const name = await focusedTileName(page);
      if (name) tiles.push(name);
      if (
        await page
          .getByRole("button", { name: "Reset view" })
          .evaluate((el) => el === document.activeElement)
      )
        break;
    }
    expect(tiles).toEqual([BEATS, SHAFT, SODIUM, HELMET, DECK, CHAMBER]);
    await expect(page.getByRole("button", { name: "Reset view" })).toBeFocused();
  });

  test("tiles show a focus ring", async ({ page }) => {
    await page.getByTestId("canvas-ground").focus();
    await page.keyboard.press("Tab");
    await expect(tile(page, BEATS)).toBeFocused();
    await expect(tile(page, BEATS)).not.toHaveCSS("outline-style", "none");
  });

  test("arrow keys pan right after load, before anything is clicked", async ({ page }) => {
    const before = (await tile(page, BEATS).boundingBox())!;
    await page.keyboard.press("ArrowRight");
    const after = (await tile(page, BEATS).boundingBox())!;
    expect(after.x).toBeLessThan(before.x);
  });

  test("arrow keys on a tile move to the neighbouring tile", async ({ page }) => {
    await tile(page, BEATS).focus();
    const steps: [string, string][] = [
      ["ArrowRight", SHAFT],
      ["ArrowRight", SODIUM],
      ["ArrowDown", HELMET],
      ["ArrowRight", CHAMBER],
      ["ArrowLeft", HELMET],
      ["ArrowDown", DECK],
      ["ArrowUp", BEATS],
    ];
    for (const [key, expected] of steps) {
      await page.keyboard.press(key);
      await expect(tile(page, expected), `${key} to ${expected}`).toBeFocused();
    }
  });

  test("Enter goes into a tile, Esc backs out to the tile, then the canvas", async ({ page }) => {
    await tile(page, SHAFT).focus();
    await page.keyboard.press("Enter");
    await expect(tile(page, SHAFT).getByRole("button", { name: "Vary" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(tile(page, SHAFT)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("canvas-ground")).toBeFocused();
  });

  test("sliders keep their arrow keys", async ({ page }) => {
    const density = tile(page, DECK).getByRole("slider", { name: "Density" });
    await density.focus();
    await page.keyboard.press("ArrowRight");
    await expect(density).toHaveValue("0.61");
    await expect(density).toBeFocused();
  });

  test("the camera follows focus to a tile that's off-screen", async ({ page }) => {
    await page.getByTestId("canvas-ground").focus();
    for (let i = 0; i < 8; i++) await page.keyboard.press("Shift+ArrowDown");
    await expect(tile(page, BEATS)).not.toBeInViewport();

    await page.keyboard.press("Tab");
    await expect(tile(page, BEATS)).toBeFocused();
    await expect(tile(page, BEATS)).toBeInViewport();
    const scroll = await page
      .getByTestId("canvas-ground")
      .evaluate((el) => [el.scrollLeft, el.scrollTop]);
    expect(scroll).toEqual([0, 0]);
  });

  test("frozen controls can't be reached in Read-only", async ({ page }) => {
    const zoom = page.getByRole("button", { name: /zoom/i });
    await zoom.click();
    await zoom.click();
    await expect(page.getByTestId("zoom-tier")).toHaveText("Read-only");

    await tile(page, SHAFT).focus();
    await page.keyboard.press("Enter");
    await expect(tile(page, SHAFT)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(tile(page, SODIUM)).toBeFocused();
  });

  test("? opens the shortcuts list, and Esc closes it", async ({ page }) => {
    await page.keyboard.press("?");
    const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("move to the next tile");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    await expect(dialog).toBeVisible();
  });
});
