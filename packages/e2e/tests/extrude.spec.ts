import { expect, test, type Page } from "@playwright/test";
import { apiUrl } from "./apiUrl";

const HELMET = "Helmet lamp: CU";
const SODIUM = "Sodium & stone";
const CHAMBER = "Chamber: plate 02 (fails once, retry works)";
const CLUSTER = "Act I: The Descent";

const tile = (page: Page, name: string) => page.getByRole("article", { name });
const picker = (page: Page) => page.getByRole("menu", { name: "Choose a kind" });
const bead = (page: Page, side: string) => page.getByRole("button", { name: `Extrude ${side}` });

test.describe("extrude by click", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, HELMET)).toBeVisible();
  });

  test("hovering a tile shows beads only on the edges with room", async ({ page }) => {
    await expect(bead(page, "east")).toHaveCount(0);
    // Helmet has the mood tile above, the shaft plate to the left and Chamber's corner
    // in the way to the right: only south is free.
    await tile(page, HELMET).hover();
    await expect(bead(page, "south")).toBeVisible();
    for (const side of ["north", "east", "west"]) await expect(bead(page, side)).toHaveCount(0);

    // Chamber floats on its own, but Helmet blocks a ghost to its west.
    await tile(page, CHAMBER).hover();
    for (const side of ["north", "east", "south"]) await expect(bead(page, side)).toBeVisible();
    await expect(bead(page, "west")).toHaveCount(0);
  });

  test("a bead lays a ghost, and the kind joins the cluster at the seam", async ({ page }) => {
    await tile(page, SODIUM).hover();
    await bead(page, "east").click();
    await expect(page.getByTestId("extrude-ghost")).toBeVisible();
    await expect(picker(page).getByRole("menuitem")).toHaveText(["Image", "Thought", "Mood"]);

    await picker(page).getByRole("menuitem", { name: "Thought" }).click();
    const laid = tile(page, "New thought inlay");
    await expect(laid).toBeVisible();
    await expect(page.getByTestId("extrude-ghost")).toHaveCount(0);
    await expect(page.getByRole("group", { name: CLUSTER }).getByRole("article")).toHaveCount(6);
    await expect(page.getByTestId("cluster-label")).toContainText("6 tiles");

    // Same top and height as the parent, one 8px seam to its right (at 100% zoom: scaled).
    const parent = (await tile(page, SODIUM).boundingBox())!;
    const box = (await laid.boundingBox())!;
    expect(Math.abs(box.y - parent.y)).toBeLessThan(1);
    expect(Math.abs(box.height - parent.height)).toBeLessThan(1);
    expect(box.x).toBeGreaterThan(parent.x + parent.width);
    expect(box.x - (parent.x + parent.width)).toBeLessThan(10);
  });

  test("Esc puts the ghost away", async ({ page }) => {
    await tile(page, CHAMBER).hover();
    await bead(page, "south").click();
    await expect(picker(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(picker(page)).toHaveCount(0);
    await expect(page.getByTestId("extrude-ghost")).toHaveCount(0);
  });

  test("keyboard: ⌥ + arrow on a tile extrudes that way, and focus moves to the new tile", async ({
    page,
  }) => {
    await tile(page, CHAMBER).focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(picker(page).getByRole("menuitem", { name: "Image" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(tile(page, "New image inlay")).toBeFocused();

    const parent = (await tile(page, CHAMBER).boundingBox())!;
    const box = (await tile(page, "New image inlay").boundingBox())!;
    expect(box.y).toBeGreaterThan(parent.y + parent.height);
    expect(Math.abs(box.x - parent.x)).toBeLessThan(1);
  });

  test("⌥ + arrow toward a blocked edge does nothing", async ({ page }) => {
    await tile(page, HELMET).focus();
    await page.keyboard.press("Alt+ArrowLeft");
    await expect(picker(page)).toHaveCount(0);
    await expect(tile(page, HELMET)).toBeFocused();
  });
});

test.describe("POST /api/inlays/:id/tiles with a size, cluster and title", () => {
  test("keeps them", async ({ request }) => {
    const res = await request.post(`${apiUrl}/api/inlays/descent/tiles`, {
      data: {
        kind: "mood",
        x: 100,
        y: 100,
        w: 190,
        h: 202,
        clusterId: "act-1",
        title: "New moodboard",
      },
    });
    expect(res.status()).toBe(201);
    expect(await res.json()).toMatchObject({
      kind: "mood",
      w: 190,
      h: 202,
      clusterId: "act-1",
      title: "New moodboard",
    });
  });
});
