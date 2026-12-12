import { expect, test, type Page } from "@playwright/test";

const BEATS = "Act I: Beats";
const CHAMBER = "Chamber: plate 02 (fails once, retry works)";

const dock = (page: Page) => page.getByRole("toolbar", { name: "Tools" });
const tool = (page: Page, name: string) => dock(page).getByRole("button", { name });
const tile = (page: Page, name: string) => page.getByRole("article", { name });
const coords = (page: Page) => page.getByTestId("camera-readout").getByTestId("coords");

test.describe("dock", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, CHAMBER)).toBeVisible();
  });

  test("shows the design's tools, with Select on", async ({ page }) => {
    await expect(dock(page).getByRole("button")).toHaveText([
      "Select",
      "Pan",
      "Lasso",
      "Link",
      "Map",
    ]);
    await expect(tool(page, "Select")).toHaveAttribute("aria-pressed", "true");
    await expect(tool(page, "Pan")).toHaveAttribute("aria-pressed", "false");
    await expect(tool(page, "Lasso")).toBeEnabled();
    const box = (await dock(page).boundingBox())!;
    const width = page.viewportSize()!.width;
    expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
  });

  test("Pan drags the view even from a tile, and leaves the tile in place", async ({ page }) => {
    await tool(page, "Pan").click();
    await expect(tool(page, "Pan")).toHaveAttribute("aria-pressed", "true");
    const before = await coords(page).textContent();
    const head = (await tile(page, CHAMBER).locator(".tile-head").boundingBox())!;
    await page.mouse.move(head.x + 20, head.y + head.height / 2);
    await page.mouse.down();
    await page.mouse.move(head.x - 100, head.y + 60, { steps: 6 });
    await page.mouse.up();
    await expect(coords(page)).not.toHaveText(before!);
    await expect(page.getByRole("status").and(page.locator(".toast"))).toHaveCount(0);
    await tool(page, "Select").click();
    await expect(tool(page, "Select")).toHaveAttribute("aria-pressed", "true");
  });

  test("H and V switch tools, and holding Space pans for the moment", async ({ page }) => {
    await page.getByRole("region", { name: /^Canvas/ }).focus();
    await page.keyboard.press("h");
    await expect(tool(page, "Pan")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("v");
    await expect(tool(page, "Select")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.down("Space");
    await expect(tool(page, "Pan")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.up("Space");
    await expect(tool(page, "Select")).toHaveAttribute("aria-pressed", "true");
  });

  test("Link drags a filament from anywhere on a tile", async ({ page }) => {
    await expect(page.getByTestId("filament")).toHaveCount(1);
    await tool(page, "Link").click();
    const from = (await tile(page, BEATS).boundingBox())!;
    const to = (await tile(page, CHAMBER).boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
    await expect(page.getByTestId("filament-draft")).toHaveCount(1);
    await page.mouse.up();
    await expect(page.getByTestId("filament")).toHaveCount(2);
    await expect(page.getByRole("status").and(page.locator(".toast"))).toContainText(
      `Linked: ${BEATS}`,
    );
  });

  test("dims until there is something to select", async ({ page }) => {
    await page.goto("/?inlay=first-run");
    await expect(dock(page).getByRole("button")).toHaveCount(5);
    for (const name of ["Select", "Pan", "Lasso", "Link", "Map"])
      await expect(tool(page, name)).toBeDisabled();
  });
});
