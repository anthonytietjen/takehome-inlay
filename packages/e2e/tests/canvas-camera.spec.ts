import { expect, test, type Page } from "@playwright/test";

const TITLES = [
  "Act I: Beats",
  "EXT. Shaft Mouth: Dusk",
  "Sodium & stone",
  "Helmet lamp: CU",
  "Cluster Deck: Act I grade",
  "Chamber: plate 02 (fails once, retry works)",
];

async function expectAllTilesInView(page: Page) {
  const viewport = page.viewportSize()!;
  for (const name of TITLES) {
    const box = (await page.getByRole("article", { name }).boundingBox())!;
    expect(box.x, name).toBeGreaterThanOrEqual(0);
    expect(box.y, name).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, name).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height, name).toBeLessThanOrEqual(viewport.height);
  }
}

const tileBox = (page: Page) =>
  page
    .getByRole("article", { name: "Act I: Beats" })
    .boundingBox()
    .then((b) => b!);

test.describe("canvas camera", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("group", { name: "Act I: The Descent" })).toBeVisible();
  });

  test("fits the whole scene in the window on load", async ({ page }) => {
    await expectAllTilesInView(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
  });

  test("dragging the ground pans the canvas and updates the coordinates", async ({ page }) => {
    const readout = page.getByTestId("camera-readout");
    const coordsBefore = await readout.getByTestId("coords").textContent();
    const before = await tileBox(page);

    // Open ground beside the cluster, clear of the dock at the bottom centre.
    const hit = await page.evaluate(() =>
      document.elementFromPoint(900, 630)?.getAttribute("data-testid"),
    );
    expect(hit).toBe("canvas-ground");
    await page.mouse.move(900, 630);
    await page.mouse.down();
    await page.mouse.move(800, 580, { steps: 5 });
    await page.mouse.up();

    const after = await tileBox(page);
    expect(Math.round(after.x - before.x)).toBe(-100);
    expect(Math.round(after.y - before.y)).toBe(-50);
    await expect(readout.getByTestId("coords")).not.toHaveText(coordsBefore!);
  });

  test("panning selects no text or images, and leaves focus on the canvas", async ({ page }) => {
    // A quick drag from the ground beside the cluster, up and across it.
    const cluster = (await page.getByRole("group", { name: "Act I: The Descent" }).boundingBox())!;
    const start = { x: cluster.x + cluster.width + 24, y: cluster.y + cluster.height - 20 };
    expect(
      await page.evaluate(
        ([x, y]) => document.elementFromPoint(x!, y!)?.getAttribute("data-testid"),
        [start.x, start.y],
      ),
    ).toBe("canvas-ground");
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x - 300, start.y - 340, { steps: 2 });
    await page.mouse.up();

    expect(await page.evaluate(() => window.getSelection()?.toString() ?? "")).toBe("");
    expect(await page.evaluate(() => window.getSelection()?.rangeCount ?? 0)).toBe(0);
    await expect(page.getByTestId("canvas-ground")).toBeFocused();
  });

  test("dragging a slider moves the slider, not the canvas", async ({ page }) => {
    const before = await tileBox(page);
    const density = page.getByRole("slider", { name: "Density" });
    const box = (await density.boundingBox())!;
    await page.mouse.move(box.x + 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    expect(await tileBox(page)).toEqual(before);
    expect(Number(await density.inputValue())).toBeGreaterThan(0.9);
  });

  test("arrow keys pan and + / - zoom", async ({ page }) => {
    const before = await tileBox(page);
    await page.getByTestId("canvas-ground").focus();
    await page.keyboard.press("ArrowRight");
    expect((await tileBox(page)).x).toBeLessThan(before.x);

    const zoom = page.getByTestId("zoom-level");
    const zoomBefore = await zoom.textContent();
    await page.keyboard.press("-");
    await expect(zoom).not.toHaveText(zoomBefore!);
  });

  test("the zoom button cycles the tiers, and Blueprint reduces tiles to names", async ({
    page,
  }) => {
    const zoom = page.getByRole("button", { name: /zoom/i });
    const tier = page.getByTestId("zoom-tier");
    const prompt = page.getByText("a mining shaft mouth at dusk, one sodium lamp, volumetric mist");

    await zoom.click();
    await expect(tier).toHaveText("Interactive");
    await expect(page.getByTestId("zoom-level")).toHaveText("100%");
    await zoom.click();
    await expect(tier).toHaveText("Read-only");
    await expect(page.getByTestId("zoom-level")).toHaveText("60%");
    await zoom.click();
    await expect(tier).toHaveText("Blueprint");
    await expect(page.getByTestId("zoom-level")).toHaveText("35%");
    await expect(prompt).toBeHidden();
    await expect(page.getByRole("heading", { name: "EXT. Shaft Mouth: Dusk" })).toBeVisible();
  });

  test("Reset view brings the whole scene back", async ({ page }) => {
    await page.getByTestId("canvas-ground").focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowDown");
    await page.getByRole("button", { name: "Reset view" }).click();
    await expectAllTilesInView(page);
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("shows the chrome and the scene with no sideways page scroll", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("banner").getByText("Inlay", { exact: true })).toBeVisible();
    await expect(page.getByRole("group", { name: "Act I: The Descent" })).toBeInViewport();
    await expect(page.getByTestId("camera-readout")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  });
});
