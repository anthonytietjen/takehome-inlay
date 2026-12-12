import { expect, test, type Page } from "@playwright/test";
import { apiUrl } from "./apiUrl";

const BEATS = "Act I: Beats";
// A job takes about 4 seconds, plus mock latency on each poll.
const JOB_TIMEOUT = 20_000;

const tile = (page: Page, name: string) => page.getByRole("article", { name });
const menu = (page: Page) => page.getByRole("menu", { name: "Lay a tile" });

/** A point on the bare ground, well clear of the seeded tiles and the chrome. */
async function bareGround(page: Page) {
  const ground = (await page.getByTestId("canvas-ground").boundingBox())!;
  return { x: ground.x + ground.width - 120, y: ground.y + 140 };
}

test.describe("laying a tile from the radial menu", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, BEATS)).toBeVisible();
  });

  test("right-click on the ground opens the menu with the six petals", async ({ page }) => {
    const at = await bareGround(page);
    await page.mouse.click(at.x, at.y, { button: "right" });
    await expect(menu(page)).toBeVisible();
    const items = menu(page).getByRole("menuitem");
    await expect(items).toHaveText([
      "Image tile",
      "Thought tile",
      "Mood tile",
      "Deck tile",
      "Comment",
      "Frame",
    ]);
    await expect(menu(page).getByRole("menuitem", { name: "Comment" })).toBeDisabled();
    await expect(menu(page).getByRole("menuitem", { name: "Frame" })).toBeDisabled();
    await expect(menu(page).getByRole("menuitem", { name: "Image tile" })).toBeFocused();
  });

  test("Esc closes the menu", async ({ page }) => {
    const at = await bareGround(page);
    await page.mouse.click(at.x, at.y, { button: "right" });
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
  });

  test("a petal lays the tile centred on the click, with a New pill, and nothing else moves", async ({
    page,
  }) => {
    const beatsBefore = (await tile(page, BEATS).boundingBox())!;
    const at = await bareGround(page);
    await page.mouse.click(at.x, at.y, { button: "right" });
    await menu(page).getByRole("menuitem", { name: "Thought tile" }).click();

    await expect(menu(page)).toHaveCount(0);
    const laid = tile(page, "Untitled note");
    await expect(laid).toBeVisible();
    await expect(laid.getByText("New", { exact: true })).toBeVisible();

    const box = (await laid.boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - at.x)).toBeLessThan(4);
    expect(Math.abs(box.y + box.height / 2 - at.y)).toBeLessThan(4);

    // The camera holds still: laying a tile never refits the view.
    const beatsAfter = (await tile(page, BEATS).boundingBox())!;
    expect(beatsAfter).toEqual(beatsBefore);
  });

  test("each kind lays with its default title", async ({ page }) => {
    const kinds = [
      ["Image tile", "Untitled plate"],
      ["Mood tile", "Untitled moodboard"],
      ["Deck tile", "Untitled deck"],
    ] as const;
    // Zoom out to clear the right of the window, then lay one below the other.
    await page.getByTestId("canvas-ground").focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("-");
    const at = await bareGround(page);
    for (const [i, [petal, title]] of kinds.entries()) {
      await page.mouse.click(at.x - 40, at.y + i * 160, { button: "right" });
      await menu(page).getByRole("menuitem", { name: petal }).click();
      await expect(tile(page, title)).toBeVisible();
    }
  });

  test("keyboard: ⇧↵ on the canvas opens the menu, arrows pick, Enter lays and focuses the tile", async ({
    page,
  }) => {
    await page.getByTestId("canvas-ground").focus();
    await page.keyboard.press("Shift+Enter");
    await expect(menu(page)).toBeVisible();
    await expect(menu(page).getByRole("menuitem", { name: "Image tile" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(menu(page).getByRole("menuitem", { name: "Thought tile" })).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(tile(page, "Untitled note")).toBeFocused();
    await expect(menu(page)).toHaveCount(0);
  });

  test("a laid tile survives a reload, and Reset scene clears it", async ({ page }) => {
    const at = await bareGround(page);
    await page.mouse.click(at.x, at.y, { button: "right" });
    await menu(page).getByRole("menuitem", { name: "Mood tile" }).click();
    await expect(tile(page, "Untitled moodboard")).toBeVisible();
    // Wait for the api to confirm it, so the saved copy is the final one.
    await expect(tile(page, "Untitled moodboard")).toHaveAttribute("data-tile-id", /^new-/);

    await page.reload();
    await expect(tile(page, "Untitled moodboard")).toBeVisible();

    await page.getByRole("button", { name: "Reset scene" }).click();
    await expect(tile(page, "Untitled moodboard")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reset scene" })).toHaveCount(0);
    await expect(tile(page, BEATS)).toBeVisible();
  });

  test("shows the tile at once, then rolls it back with the error if the api refuses", async ({
    page,
  }) => {
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/inlays/*/tiles", async (route) => {
      await held;
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          error: { code: "INTERNAL_ERROR", message: "Something went wrong", requestId: "r-1" },
        }),
      });
    });

    const at = await bareGround(page);
    await page.mouse.click(at.x, at.y, { button: "right" });
    await menu(page).getByRole("menuitem", { name: "Thought tile" }).click();
    await expect(tile(page, "Untitled note")).toBeVisible();

    release();
    await expect(tile(page, "Untitled note")).toHaveCount(0);
    await expect(page.getByRole("alert")).toContainText("Couldn't lay the tile");
    await expect(page.getByRole("alert")).toContainText("Something went wrong");
  });

  test("a laid image tile can be generated", async ({ page }) => {
    const at = await bareGround(page);
    await page.mouse.click(at.x, at.y, { button: "right" });
    await menu(page).getByRole("menuitem", { name: "Image tile" }).click();
    const laid = tile(page, "Untitled plate");
    await expect(laid).toHaveAttribute("data-tile-id", /^new-image-/);

    await laid.getByRole("button", { name: "Make it" }).click();
    await expect(laid.getByRole("img")).toBeVisible({ timeout: JOB_TIMEOUT });
  });
});

test.describe("POST /api/inlays/:id/tiles", () => {
  test("lays a tile with defaults, centred on the given point", async ({ request }) => {
    const res = await request.post(`${apiUrl}/api/inlays/descent/tiles`, {
      data: { kind: "thought", x: 100, y: 50 },
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.id).toMatch(/^new-thought-/);
    expect(body).toMatchObject({ kind: "thought", title: "Untitled note", clusterId: null });
    expect(body.x + body.w / 2).toBe(100);
    expect(body.y + body.h / 2).toBe(50);
  });

  test("returns 400 for an unknown kind", async ({ request }) => {
    const res = await request.post(`${apiUrl}/api/inlays/descent/tiles`, {
      data: { kind: "comment", x: 0, y: 0 },
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  test("returns 404 for an unknown inlay", async ({ request }) => {
    const res = await request.post(`${apiUrl}/api/inlays/nope/tiles`, {
      data: { kind: "image", x: 0, y: 0 },
    });
    expect(res.status()).toBe(404);
  });
});
