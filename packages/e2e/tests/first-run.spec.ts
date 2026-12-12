import { expect, test, type Page } from "@playwright/test";
import { apiUrl } from "./apiUrl";

const tile = (page: Page, name: string) => page.getByRole("article", { name });
const empty = (page: Page) => page.getByRole("heading", { name: "Lay your first inlay" });

/** The presets and the tiles each one lays, in reading order. */
const PRESETS = [
  ["Story outline & script", ["Outline", "First plate", "Script: scene 1"]],
  ["Moodboard & aesthetic deck", ["Style reference", "Key frame", "First plate", "Cluster deck"]],
  ["Freeform concept board", ["Outline", "First plate", "Style reference", "Cluster deck"]],
] as const;

/** True when the whole element is inside the window. */
const inView = (page: Page, name: string) =>
  page.getByRole("group", { name }).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
  });

test.describe("first run", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/?inlay=first-run");
    await expect(empty(page)).toBeVisible();
  });

  test("offers the three presets and the right-click hint", async ({ page }) => {
    await expect(page.getByText(/Right-click anywhere on the canvas/)).toBeVisible();
    for (const [name] of PRESETS) {
      await expect(page.getByRole("button", { name })).toBeVisible();
    }
  });

  for (const [name, titles] of PRESETS) {
    test(`${name} lays its starter cluster and frames it`, async ({ page }) => {
      await page.getByRole("button", { name }).click();

      const cluster = page.getByRole("group", { name });
      await expect(cluster).toBeVisible();
      await expect(cluster.getByRole("article")).toHaveText(titles.map((t) => new RegExp(t)));
      await expect(page.getByRole("status").and(page.locator(".toast"))).toContainText(
        `Laid: ${name}`,
      );
      await expect(empty(page)).toHaveCount(0);
      await expect.poll(() => inView(page, name)).toBe(true);
    });
  }

  test("the starter's first plate starts generating at once", async ({ page }) => {
    await page.getByRole("button", { name: "Freeform concept board" }).click();
    const plate = tile(page, "First plate");
    await expect(plate.getByText(/^(Queued|Refining)$/)).toBeVisible();
    await expect(plate.getByRole("img")).toBeVisible({ timeout: 20_000 });
  });

  test("right-click on the empty canvas lays a tile", async ({ page }) => {
    const ground = (await page.getByTestId("canvas-ground").boundingBox())!;
    await page.mouse.click(ground.x + 160, ground.y + ground.height - 160, { button: "right" });
    await page
      .getByRole("menu", { name: "Lay a tile" })
      .getByRole("menuitem", { name: "Thought tile" })
      .click();
    await expect(tile(page, "Untitled note")).toBeVisible();
    await expect(empty(page)).toHaveCount(0);
  });

  test("the starter survives a reload, and Back to the empty void clears it", async ({ page }) => {
    await page.getByRole("button", { name: "Story outline & script" }).click();
    await expect(tile(page, "Outline")).toHaveAttribute("data-tile-id", /^new-/);

    await page.reload();
    await expect(page.getByRole("group", { name: "Story outline & script" })).toBeVisible();

    await page.getByRole("button", { name: "Back to the empty void" }).click();
    await expect(empty(page)).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
  });

  test("the presets are reachable from the keyboard", async ({ page }) => {
    const story = page.getByRole("button", { name: "Story outline & script" });
    for (let i = 0; i < 10 && !(await story.evaluate((el) => el === document.activeElement)); i++)
      await page.keyboard.press("Tab");
    await expect(story).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("group", { name: "Story outline & script" })).toBeVisible();
  });
});

test.describe("POST /api/inlays/:id/starters", () => {
  test("lays a named cluster with its tiles", async ({ request }) => {
    const res = await request.post(`${apiUrl}/api/inlays/first-run/starters`, {
      data: { starter: "story", x: 0, y: 0 },
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.clusters).toHaveLength(1);
    expect(body.clusters[0].name).toBe("Story outline & script");
    expect(body.tiles.map((t: { title: string }) => t.title)).toEqual([
      "Outline",
      "First plate",
      "Script: scene 1",
    ]);
    for (const t of body.tiles) expect(t.clusterId).toBe(body.clusters[0].id);
  });

  test("returns 400 for an unknown starter", async ({ request }) => {
    const res = await request.post(`${apiUrl}/api/inlays/first-run/starters`, {
      data: { starter: "nope", x: 0, y: 0 },
    });
    expect(res.status()).toBe(400);
  });
});
