import { expect, test, type Page } from "@playwright/test";

const BEATS = "Act I: Beats";
const DECK = "Cluster Deck: Act I grade";
const CHAMBER = "Chamber: plate 02 (fails once, retry works)";

const tile = (page: Page, name: string) => page.getByRole("article", { name });
const label = (page: Page) => page.getByTestId("cluster-label");
const box = async (page: Page, name: string) => (await tile(page, name).boundingBox())!;

/** The canvas zoom, from the readout (e.g. "88%" → 0.88). */
async function zoom(page: Page) {
  return parseInt((await page.getByTestId("zoom-level").textContent())!, 10) / 100;
}

/** Drags from the middle of an element's box by dx, dy window pixels. */
async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 10 });
  await page.mouse.up();
}

async function dragLabel(page: Page, dx: number, dy: number) {
  const b = (await label(page).boundingBox())!;
  await drag(page, { x: b.x + 12, y: b.y + b.height / 2 }, dx, dy);
}

async function dragChamber(page: Page, dx: number, dy: number) {
  const b = await box(page, CHAMBER);
  await drag(page, { x: b.x + 40, y: b.y + 14 }, dx, dy);
}

test.describe("moving clusters and tiles", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, CHAMBER)).toBeVisible();
  });

  test("dragging a cluster's label moves the whole cluster as one body", async ({ page }) => {
    const beats = await box(page, BEATS);
    const deck = await box(page, DECK);
    const chamber = await box(page, CHAMBER);
    await dragLabel(page, -60, 120);

    const b2 = await box(page, BEATS);
    const d2 = await box(page, DECK);
    expect(b2.x - beats.x).toBeCloseTo(-60, 0);
    expect(b2.y - beats.y).toBeCloseTo(120, 0);
    expect(d2.x - deck.x).toBeCloseTo(b2.x - beats.x, 0);
    expect(d2.y - deck.y).toBeCloseTo(b2.y - beats.y, 0);
    expect(await box(page, CHAMBER)).toEqual(chamber);
    await expect(page.getByRole("status").and(page.locator(".toast"))).toContainText(
      "Moved Act I: The Descent",
    );
  });

  test("dragging a floating tile by its header moves it, and its filament follows", async ({
    page,
  }) => {
    const before = await box(page, CHAMBER);
    const path = await page.locator("[data-testid=filament] .filament-line").getAttribute("d");
    await dragChamber(page, 80, 60);
    const after = await box(page, CHAMBER);
    expect(after.x - before.x).toBeCloseTo(80, 0);
    expect(after.y - before.y).toBeCloseTo(60, 0);
    await expect(page.locator("[data-testid=filament] .filament-line")).not.toHaveAttribute(
      "d",
      path!,
    );
  });

  test("⌘Z puts a moved cluster back, and ⇧⌘Z moves it again", async ({ page }) => {
    const beats = await box(page, BEATS);
    await dragLabel(page, -60, 120);
    await page.keyboard.press("ControlOrMeta+z");
    expect(await box(page, BEATS)).toEqual(beats);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    expect((await box(page, BEATS)).y - beats.y).toBeCloseTo(120, 0);
  });

  test("a move that would overlap another tile springs back", async ({ page }) => {
    const before = await box(page, CHAMBER);
    const beats = await box(page, BEATS);
    await dragChamber(page, beats.x - before.x + 20, beats.y - before.y + 20);
    expect(await box(page, CHAMBER)).toEqual(before);
    await expect(page.getByRole("status").and(page.locator(".toast"))).toContainText(
      "No room there",
    );
  });

  test("⇧ + arrow moves a focused tile's cluster, or a floating tile, one grid step", async ({
    page,
  }) => {
    const step = 30 * (await zoom(page));
    const beats = await box(page, BEATS);
    const deck = await box(page, DECK);
    await tile(page, BEATS).focus();
    await page.keyboard.press("Shift+ArrowUp");
    await expect(tile(page, BEATS)).toBeFocused();
    expect((await box(page, BEATS)).y - beats.y).toBeCloseTo(-step, 0);
    expect((await box(page, DECK)).y - deck.y).toBeCloseTo(-step, 0);

    const chamber = await box(page, CHAMBER);
    await tile(page, CHAMBER).focus();
    await page.keyboard.press("Shift+ArrowRight");
    expect((await box(page, CHAMBER)).x - chamber.x).toBeCloseTo(step, 0);
    expect((await box(page, BEATS)).y - beats.y).toBeCloseTo(-step, 0);
  });

  test("moves survive a reload, and Reset scene puts tiles back", async ({ page }) => {
    await tile(page, CHAMBER).focus();
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("Shift+ArrowDown");
    const moved = (await tile(page, CHAMBER).getAttribute("style"))!;
    await page.reload();
    await expect(tile(page, CHAMBER)).toHaveAttribute("style", moved);

    await page.getByRole("button", { name: "Reset scene" }).click();
    await expect(tile(page, CHAMBER)).not.toHaveAttribute("style", moved);
  });

  test("tiles and clusters still move when zoomed out of the Interactive tier", async ({
    page,
  }) => {
    await page.getByTestId("canvas-ground").focus();
    await page.keyboard.press("-");
    await page.keyboard.press("-");
    await expect(page.getByTestId("canvas-ground")).toHaveAttribute("data-tier", "Read-only");

    const before = await box(page, CHAMBER);
    await dragChamber(page, 60, 50);
    const after = await box(page, CHAMBER);
    expect(after.x - before.x).toBeCloseTo(60, 0);
    expect(after.y - before.y).toBeCloseTo(50, 0);

    const step = 30 * (await zoom(page));
    await tile(page, CHAMBER).focus();
    await page.keyboard.press("Shift+ArrowDown");
    expect((await box(page, CHAMBER)).y - after.y).toBeCloseTo(step, 0);

    const beats = await box(page, BEATS);
    await dragLabel(page, -40, 30);
    expect((await box(page, BEATS)).x - beats.x).toBeCloseTo(-40, 0);
  });
});
