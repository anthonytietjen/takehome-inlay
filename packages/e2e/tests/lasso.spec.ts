import { expect, test, type Page } from "@playwright/test";

const BEATS = "Act I: Beats";
const SHAFT = "EXT. Shaft Mouth: Dusk";
const CHAMBER = "Chamber: plate 02 (fails once, retry works)";

const tile = (page: Page, name: string) => page.getByRole("article", { name });
const tool = (page: Page, name: string) =>
  page.getByRole("toolbar", { name: "Tools" }).getByRole("button", { name });
const selected = (page: Page) => page.locator("[data-tile-id][data-selected]");

async function centre(page: Page, name: string) {
  const b = (await tile(page, name).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** Draws a loop through these window points with the Lasso tool. */
async function lasso(page: Page, points: { x: number; y: number }[]) {
  await tool(page, "Lasso").click();
  await page.mouse.move(points[0]!.x, points[0]!.y);
  await page.mouse.down();
  for (const p of [...points.slice(1), points[0]!]) await page.mouse.move(p.x, p.y, { steps: 4 });
  await expect(page.getByTestId("lasso-path")).toHaveCount(1);
  await page.mouse.up();
}

/** A box around some points, padded. */
const around = (ps: { x: number; y: number }[], pad = 24) => {
  const xs = ps.map((p) => p.x);
  const ys = ps.map((p) => p.y);
  const [l, r, t, b] = [
    Math.min(...xs) - pad,
    Math.max(...xs) + pad,
    Math.min(...ys) - pad,
    Math.max(...ys) + pad,
  ];
  return [
    { x: l, y: t },
    { x: r, y: t },
    { x: r, y: b },
    { x: l, y: b },
  ];
};

test.describe("lasso", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, CHAMBER)).toBeVisible();
  });

  test("a loop selects the tiles inside it, as the design marks them", async ({ page }) => {
    await lasso(page, around([await centre(page, BEATS), await centre(page, SHAFT)]));
    await expect(selected(page)).toHaveCount(2);
    await expect(tile(page, BEATS).getByText("Selected", { exact: true })).toBeVisible();
    await expect(tile(page, SHAFT).getByText("Selected", { exact: true })).toBeVisible();
    await expect(page.getByRole("status").and(page.locator(".toast"))).toContainText(
      "2 tiles selected",
    );
    // Back to Select, so the selection can be moved straight away.
    await expect(tool(page, "Select")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(selected(page)).toHaveCount(0);
  });

  test("⌫ deletes the selection as one step, and Undo brings it all back", async ({ page }) => {
    const before = await page.getByRole("article").count();
    await lasso(page, around([await centre(page, BEATS), await centre(page, SHAFT)]));
    await page.keyboard.press("Backspace");
    await expect(page.getByRole("article")).toHaveCount(before - 2);
    await expect(page.getByRole("status").and(page.locator(".toast"))).toContainText(
      "Deleted 2 tiles",
    );
    await page.getByRole("button", { name: /Undo/ }).click();
    await expect(page.getByRole("article")).toHaveCount(before);
  });

  test("⇧ arrow moves the selection", async ({ page }) => {
    const start = (await tile(page, CHAMBER).boundingBox())!;
    await lasso(page, around([await centre(page, CHAMBER)], 40));
    await expect(selected(page)).toHaveCount(1);
    await page.keyboard.press("Shift+ArrowRight");
    await expect
      .poll(async () => (await tile(page, CHAMBER).boundingBox())!.x)
      .toBeGreaterThan(start.x + 10);
  });

  test("S picks tiles from the keyboard, ⌘A takes them all, and a drag moves them together", async ({
    page,
  }) => {
    await tile(page, CHAMBER).focus();
    await page.keyboard.press("s");
    await tile(page, BEATS).focus();
    await page.keyboard.press("s");
    await expect(selected(page)).toHaveCount(2);
    await page.keyboard.press("s");
    await expect(selected(page)).toHaveCount(1);
    await page.keyboard.press("s");

    // Dragging the selected floating tile carries the other's cluster along.
    const label = page.locator(".cluster-label").first();
    const labelBefore = (await label.boundingBox())!;
    const head = (await tile(page, CHAMBER).locator(".tile-head").boundingBox())!;
    await page.mouse.move(head.x + 20, head.y + head.height / 2);
    await page.mouse.down();
    await page.mouse.move(head.x + 20, head.y + head.height / 2 + 90, { steps: 6 });
    await page.mouse.up();
    await expect
      .poll(async () => (await label.boundingBox())!.y)
      .toBeGreaterThan(labelBefore.y + 30);

    await page.getByRole("region", { name: /^Canvas/ }).focus();
    await page.keyboard.press("ControlOrMeta+a");
    await expect(selected(page)).toHaveCount(await page.getByRole("article").count());
  });
});
