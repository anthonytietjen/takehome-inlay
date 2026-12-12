import { expect, test, type Page } from "@playwright/test";

const BEATS = "Act I: Beats";
const CHAMBER = "Chamber: plate 02 (fails once, retry works)";
const SODIUM = "Sodium & stone";
const HELMET = "Helmet lamp: CU";

const tile = (page: Page, name: string) => page.getByRole("article", { name });
const filaments = (page: Page) => page.getByTestId("filament");

async function tileId(page: Page, name: string) {
  return (await tile(page, name).getAttribute("data-tile-id"))!;
}

/** Drags from one of a tile's docking ports to the middle of another tile. */
async function dragLink(page: Page, from: string, to: string) {
  await tile(page, from).hover();
  const port = (await page
    .locator(`[data-port-for="${await tileId(page, from)}"]`)
    .first()
    .boundingBox())!;
  const target = (await tile(page, to).boundingBox())!;
  await page.mouse.move(port.x + port.width / 2, port.y + port.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + 30, { steps: 8 });
  await expect(page.getByTestId("filament-draft")).toHaveCount(1);
  await page.mouse.up();
}

test.describe("filaments", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, CHAMBER)).toBeVisible();
  });

  test("the seeded filament runs from the moodboard to the chamber plate", async ({ page }) => {
    await expect(filaments(page)).toHaveCount(1);
    await expect(filaments(page)).toHaveAttribute("data-from", await tileId(page, SODIUM));
    await expect(filaments(page)).toHaveAttribute("data-to", await tileId(page, CHAMBER));
  });

  test("hovering a tile shows its docking ports; dragging one to another tile links them", async ({
    page,
  }) => {
    await tile(page, BEATS).hover();
    await expect(page.locator(`[data-port-for="${await tileId(page, BEATS)}"]`)).toHaveCount(8);

    await dragLink(page, BEATS, HELMET);
    await expect(filaments(page)).toHaveCount(2);
    await expect(page.getByTestId("filament-draft")).toHaveCount(0);
    await expect(page.getByRole("status").and(page.locator(".toast"))).toContainText(
      `Linked: ${BEATS} → ${HELMET}`,
    );
    const made = filaments(page).nth(1);
    await expect(made).toHaveAttribute("data-from", await tileId(page, BEATS));
    await expect(made).toHaveAttribute("data-to", await tileId(page, HELMET));
  });

  test("dropping a filament on empty canvas links nothing", async ({ page }) => {
    await tile(page, BEATS).hover();
    const port = (await page.locator(`[data-port-for]`).first().boundingBox())!;
    const ground = (await page.getByTestId("canvas-ground").boundingBox())!;
    await page.mouse.move(port.x + 3, port.y + 3);
    await page.mouse.down();
    await page.mouse.move(ground.x + 40, ground.y + ground.height - 120, { steps: 6 });
    await page.mouse.up();
    await expect(filaments(page)).toHaveCount(1);
  });

  test("L links from the keyboard: arrows pick the tile, Enter links, Esc cancels", async ({
    page,
  }) => {
    await tile(page, BEATS).focus();
    await page.keyboard.press("l");
    await expect(page.getByRole("status").and(page.locator(".toast"))).toContainText(
      `Linking from ${BEATS}`,
    );
    await expect(page.getByTestId("filament-draft")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("filament-draft")).toHaveCount(0);
    await expect(tile(page, BEATS)).toBeFocused();

    await page.keyboard.press("l");
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("[data-link-target]")).toHaveAttribute(
      "data-tile-id",
      await tileId(page, "EXT. Shaft Mouth: Dusk"),
    );
    await page.keyboard.press("Enter");
    await expect(filaments(page)).toHaveCount(2);
    await expect(tile(page, BEATS)).toBeFocused();
  });

  test("linking a linked pair unlinks it, and ⌘Z brings the filament back", async ({ page }) => {
    await dragLink(page, SODIUM, CHAMBER);
    await expect(filaments(page)).toHaveCount(0);
    await expect(page.getByRole("status").and(page.locator(".toast"))).toContainText(
      `Unlinked ${SODIUM} and ${CHAMBER}`,
    );
    await page.keyboard.press("ControlOrMeta+z");
    await expect(filaments(page)).toHaveCount(1);
  });

  test("deleting a tile drops its filaments until the delete is undone", async ({ page }) => {
    await tile(page, CHAMBER).focus();
    await page.keyboard.press("Delete");
    await expect(filaments(page)).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(filaments(page)).toHaveCount(1);
  });

  test("filaments survive a reload, and Reset scene puts back the seeded ones", async ({
    page,
  }) => {
    await dragLink(page, BEATS, HELMET);
    await dragLink(page, SODIUM, CHAMBER);
    await expect(filaments(page)).toHaveCount(1);
    await page.reload();
    await expect(tile(page, HELMET)).toBeVisible();
    await expect(filaments(page)).toHaveCount(1);
    await expect(filaments(page)).toHaveAttribute("data-to", await tileId(page, HELMET));

    await page.getByRole("button", { name: "Reset scene" }).click();
    await expect(filaments(page)).toHaveCount(1);
    await expect(filaments(page)).toHaveAttribute("data-to", await tileId(page, CHAMBER));
  });

  test("ports hide below the Interactive tier, but filaments stay drawn", async ({ page }) => {
    await page.getByTestId("canvas-ground").focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press("-");
    await expect(page.getByTestId("canvas-ground")).not.toHaveAttribute("data-tier", "Interactive");
    await tile(page, BEATS).hover();
    await expect(page.locator("[data-port-for]")).toHaveCount(0);
    await expect(filaments(page)).toHaveCount(1);
  });

  test("ports look like the design: dormant recesses that light on approach, seated pads lit", async ({
    page,
  }) => {
    const zoomLevel = parseInt((await page.getByTestId("zoom-level").textContent())!, 10) / 100;
    await tile(page, BEATS).hover();
    const east = page
      .locator(`[data-port-for="${await tileId(page, BEATS)}"][data-side="east"]`)
      .first();
    const box = (await east.boundingBox())!;
    expect(box.width).toBeCloseTo(14 * zoomLevel, 0);
    expect(box.height).toBeCloseTo(34 * zoomLevel, 0);
    // Milled into the rim: mostly inside the tile's edge.
    const beats = (await tile(page, BEATS).boundingBox())!;
    expect(box.x + box.width / 2).toBeLessThan(beats.x + beats.width);
    await expect(east).toHaveCSS("background-image", /linear-gradient/);
    await expect(east).not.toHaveAttribute("data-lit");

    // Within 64px (in canvas pixels) the pad lights; it isn't a hover.
    await page.mouse.move(box.x + box.width / 2 - 40 * zoomLevel, box.y + box.height / 2);
    await expect(east).toHaveAttribute("data-lit", "true");

    // A seated filament ends in a lit pad with its ink core.
    await expect(filaments(page).locator(".port-pad")).toHaveCount(2);
    await expect(filaments(page).locator(".port-core")).toHaveCount(2);
  });
});
