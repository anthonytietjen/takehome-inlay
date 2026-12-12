import { expect, test, type Page } from "@playwright/test";

const CHAMBER = "Chamber: plate 02 (fails once, retry works)";
const SODIUM = "Sodium & stone";
const DECK = "Cluster Deck: Act I grade";

const tile = (page: Page, name: string) => page.getByRole("article", { name });
const ghost = (page: Page) => page.getByTestId("extrude-ghost");
const picker = (page: Page) => page.getByRole("menu", { name: "Choose a kind" });

/** The canvas zoom, from the readout (e.g. "88%" → 0.88). */
async function zoom(page: Page) {
  return parseInt((await page.getByTestId("zoom-level").textContent())!, 10) / 100;
}

/** Presses a tile's bead on one side and returns where it is, in window pixels. */
async function pressBead(page: Page, name: string, side: string) {
  await tile(page, name).hover();
  const box = (await page.getByRole("button", { name: `Extrude ${side}` }).boundingBox())!;
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  return at;
}

test.describe("drag to extrude", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, CHAMBER)).toBeVisible();
  });

  test("the ghost follows the pointer with its live size, and the parent stays put", async ({
    page,
  }) => {
    const before = (await tile(page, CHAMBER).boundingBox())!;
    const at = await pressBead(page, CHAMBER, "east");
    await page.mouse.move(at.x + 40, at.y, { steps: 4 });
    await expect(ghost(page)).toContainText(/Pulling: \d+ × 200/);
    const first = (await ghost(page).boundingBox())!;
    await page.mouse.move(at.x + 70, at.y, { steps: 4 });
    const second = (await ghost(page).boundingBox())!;
    expect(second.width - first.width).toBeGreaterThan(20);
    expect(await tile(page, CHAMBER).boundingBox()).toEqual(before);
    await page.mouse.up();
  });

  test("near a ratio it snaps and names it; release asks for a kind", async ({ page }) => {
    const z = await zoom(page);
    const at = await pressBead(page, CHAMBER, "east");
    // Chamber is 200 tall: a pull of about 200 is square. Stop a few pixels short.
    await page.mouse.move(at.x + (8 + 195) * z, at.y, { steps: 8 });
    await expect(ghost(page)).toContainText("1:1 · 200 × 200 · Snapping to square");
    await page.mouse.up();

    await expect(picker(page)).toBeVisible();
    await picker(page).getByRole("menuitem", { name: "Image" }).click();
    const laid = tile(page, "New image inlay");
    const box = (await laid.boundingBox())!;
    expect(Math.abs(box.width - box.height)).toBeLessThan(1);
  });

  test("a drag that joins a cluster says so", async ({ page }) => {
    const at = await pressBead(page, SODIUM, "east");
    await page.mouse.move(at.x + 160, at.y, { steps: 8 });
    await page.mouse.up();
    await picker(page).getByRole("menuitem", { name: "Thought" }).click();
    await expect(tile(page, "New thought inlay")).toBeVisible();
    await expect(page.getByRole("status").and(page.locator(".toast"))).toContainText(
      "Joined: one cluster",
    );
    await expect(page.getByTestId("cluster-label")).toContainText("6 tiles");
  });

  test("the ghost stops one seam short of a neighbour", async ({ page }) => {
    const at = await pressBead(page, DECK, "east");
    await page.mouse.move(at.x + 900, at.y, { steps: 10 });
    const g = (await ghost(page).boundingBox())!;
    const chamber = (await tile(page, CHAMBER).boundingBox())!;
    expect(g.x + g.width).toBeLessThanOrEqual(chamber.x);
    expect(chamber.x - (g.x + g.width)).toBeLessThan(10);
    await page.mouse.up();
  });

  test("a drag too short to make a tile puts the ghost away", async ({ page }) => {
    const at = await pressBead(page, CHAMBER, "east");
    await page.mouse.move(at.x + 12, at.y, { steps: 3 });
    await page.mouse.up();
    await expect(ghost(page)).toHaveCount(0);
    await expect(picker(page)).toHaveCount(0);
  });
});
