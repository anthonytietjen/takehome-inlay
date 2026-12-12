import { expect, test, type Page } from "@playwright/test";
import { apiUrl } from "./apiUrl";

const CHAMBER = "Chamber: plate 02 (fails once, retry works)";
const NEW = "New image inlay";

const tile = (page: Page, name: string) => page.getByRole("article", { name });
const newCluster = (page: Page) => page.getByRole("group", { name: "Untitled cluster" });
const toast = (page: Page) => page.getByRole("status").and(page.locator(".toast"));

/** Extrudes an image tile south of the floating Chamber tile, from the keyboard. */
async function extrudeFromChamber(page: Page) {
  await tile(page, CHAMBER).focus();
  await page.keyboard.press("Alt+ArrowDown");
  await page
    .getByRole("menu", { name: "Choose a kind" })
    .getByRole("menuitem", { name: "Image" })
    .click();
  await expect(tile(page, NEW)).toHaveAttribute("data-tile-id", /^new-image-/);
}

test.describe("extruding from a floating tile", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, CHAMBER)).toBeVisible();
  });

  test("forms a new cluster around both tiles", async ({ page }) => {
    await expect(newCluster(page)).toHaveCount(0);
    await extrudeFromChamber(page);
    await expect(newCluster(page)).toBeVisible();
    await expect(newCluster(page).getByRole("article")).toHaveText([
      new RegExp("Chamber: plate 02"),
      new RegExp(NEW),
    ]);
    await expect(
      page.getByTestId("cluster-label").filter({ hasText: "Untitled cluster" }),
    ).toContainText("2 tiles", { ignoreCase: true });
    await expect(toast(page)).toContainText("Joined: one cluster");
  });

  test("one undo takes the tile and the cluster away, and redo brings both back", async ({
    page,
  }) => {
    await extrudeFromChamber(page);
    await page.getByTestId("canvas-ground").focus();
    await page.keyboard.press("ControlOrMeta+z");
    await expect(tile(page, NEW)).toHaveCount(0);
    await expect(newCluster(page)).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(newCluster(page).getByRole("article")).toHaveCount(2);
  });

  test("is kept after a reload, and Reset scene clears it", async ({ page }) => {
    await extrudeFromChamber(page);
    await page.reload();
    await expect(newCluster(page).getByRole("article")).toHaveCount(2);
    await page.getByRole("button", { name: /Reset scene/ }).click();
    await expect(newCluster(page)).toHaveCount(0);
    await expect(tile(page, CHAMBER)).toBeVisible();
  });

  test("the new cluster moves as one body by its label", async ({ page }) => {
    await extrudeFromChamber(page);
    const label = page.getByTestId("cluster-label").filter({ hasText: "Untitled cluster" });
    const before = (await tile(page, CHAMBER).boundingBox())!;
    const b = (await label.boundingBox())!;
    await page.mouse.move(b.x + 12, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + 12, b.y + b.height / 2 + 60, { steps: 8 });
    await page.mouse.up();
    const after = (await tile(page, CHAMBER).boundingBox())!;
    expect(after.y - before.y).toBeGreaterThan(40);
  });
});

test.describe("POST /api/inlays/:id/clusters", () => {
  test("makes a named cluster around known tiles", async ({ request }) => {
    const res = await request.post(`${apiUrl}/api/inlays/descent/clusters`, {
      data: { name: "Untitled cluster", tileIds: ["chamber-plate-02"] },
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.name).toBe("Untitled cluster");
    expect(body.id).toMatch(/^new-cluster-[0-9a-z]+$/);
  });

  test("refuses no tiles (400) and an unknown tile or inlay (404)", async ({ request }) => {
    const url = `${apiUrl}/api/inlays/descent/clusters`;
    expect((await request.post(url, { data: { name: "A", tileIds: [] } })).status()).toBe(400);
    expect((await request.post(url, { data: { name: "A", tileIds: ["nope"] } })).status()).toBe(
      404,
    );
    expect(
      (
        await request.post(`${apiUrl}/api/inlays/nope/clusters`, {
          data: { name: "A", tileIds: ["chamber-plate-02"] },
        })
      ).status(),
    ).toBe(404);
  });
});
