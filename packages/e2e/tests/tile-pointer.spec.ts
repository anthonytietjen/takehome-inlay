import { expect, test, type Page } from "@playwright/test";

const BEATS = "Act I: Beats";
const SHAFT = "EXT. Shaft Mouth: Dusk";
const CHAMBER = "Chamber: plate 02 (fails once, retry works)";

const tile = (page: Page, name: string) => page.getByRole("article", { name });
const cursor = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).cursor);

test.describe("pointer on tiles", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, BEATS)).toBeVisible();
  });

  test("dragging across a tile's body selects no text", async ({ page }) => {
    const b = (await tile(page, BEATS).boundingBox())!;
    await page.mouse.move(b.x + 20, b.y + 60);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width + 200, b.y + b.height - 20, { steps: 10 });
    await page.mouse.up();
    expect(await page.evaluate(() => window.getSelection()?.toString() ?? "")).toBe("");
  });

  test("text fields on the canvas still select", async ({ page }) => {
    await page.getByRole("button", { name: /^Comment by/ }).click();
    const reply = page.getByRole("textbox", { name: "Reply" });
    await reply.fill("Pull the mist back");
    expect(await reply.evaluate((el) => getComputedStyle(el).userSelect)).not.toBe("none");
    await reply.selectText();
    expect(
      await reply.evaluate((el: HTMLTextAreaElement) =>
        el.value.slice(el.selectionStart, el.selectionEnd),
      ),
    ).toBe("Pull the mist back");
  });

  test("only what can be dragged shows the hand", async ({ page }) => {
    // A tile's body, and a clustered tile's header, can't be dragged.
    expect(await tile(page, SHAFT).evaluate((el) => getComputedStyle(el).cursor)).toBe("default");
    expect(
      await tile(page, BEATS)
        .locator(".tile-head")
        .evaluate((el) => getComputedStyle(el).cursor),
    ).toBe("default");
    // A cluster's label and a floating tile's header can.
    expect(await cursor(page, "[data-testid=cluster-label]")).toBe("grab");
    expect(
      await tile(page, CHAMBER)
        .locator(".tile-head")
        .evaluate((el) => getComputedStyle(el).cursor),
    ).toBe("grab");
  });
});
