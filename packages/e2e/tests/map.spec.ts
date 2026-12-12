import { expect, test, type Page } from "@playwright/test";

const CHAMBER = "Chamber: plate 02 (fails once, retry works)";
const CLUSTER = "Act I: The Descent";

const mapButton = (page: Page) =>
  page.getByRole("toolbar", { name: "Tools" }).getByRole("button", { name: "Map" });
const altitude = (page: Page) => page.getByRole("region", { name: "Altitude" });
const coords = (page: Page) => page.getByTestId("camera-readout").getByTestId("coords");
const ground = (page: Page) => page.getByRole("region", { name: /^Canvas/ });

test.describe("map (Altitude)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("article", { name: CHAMBER })).toBeVisible();
  });

  test("Map opens the Altitude panel with the clusters, counts and you", async ({ page }) => {
    await expect(altitude(page)).toHaveCount(0);
    await mapButton(page).click();
    await expect(mapButton(page)).toHaveAttribute("aria-pressed", "true");
    const tiles = await page.getByRole("article").count();
    await expect(altitude(page)).toContainText(new RegExp(`1 cluster · ${tiles} tiles`, "i"));
    await expect(altitude(page).getByRole("button", { name: `Fly to ${CLUSTER}` })).toBeVisible();
    await expect(altitude(page).getByTestId("radar-you")).toBeVisible();
    await expect(altitude(page).getByTestId("radar-tile")).toHaveCount(tiles);
    // Above the readout at the bottom right, as in the design.
    const panel = (await altitude(page).boundingBox())!;
    const readout = (await page.getByTestId("camera-readout").boundingBox())!;
    expect(panel.y + panel.height).toBeLessThan(readout.y);
    expect(Math.round(panel.width)).toBe(320);
    await mapButton(page).click();
    await expect(altitude(page)).toHaveCount(0);
  });

  test("M toggles the map", async ({ page }) => {
    await ground(page).focus();
    await page.keyboard.press("m");
    await expect(altitude(page)).toBeVisible();
    await page.keyboard.press("m");
    await expect(altitude(page)).toHaveCount(0);
  });

  test("a press on the map moves the view there", async ({ page }) => {
    await mapButton(page).click();
    const before = await coords(page).textContent();
    const you = (await altitude(page).getByTestId("radar-you").boundingBox())!;
    const map = (await altitude(page).getByTestId("radar-map").boundingBox())!;
    await page.mouse.click(map.x + map.width - 6, map.y + map.height - 6);
    await expect(coords(page)).not.toHaveText(before!);
    await expect
      .poll(async () => (await altitude(page).getByTestId("radar-you").boundingBox())!.x)
      .toBeGreaterThan(you.x);
  });

  test("a cluster's label flies to it", async ({ page }) => {
    // Pan the cluster out of view first.
    await page.keyboard.press("Escape");
    await ground(page).focus();
    for (let i = 0; i < 8; i++) await page.keyboard.press("Shift+ArrowRight");
    const cluster = page.locator("[data-cluster-id]").first();
    await expect(cluster).not.toBeInViewport({ ratio: 0.5 });
    await mapButton(page).click();
    await altitude(page)
      .getByRole("button", { name: `Fly to ${CLUSTER}` })
      .click();
    await expect(cluster).toBeInViewport({ ratio: 0.9 });
  });

  test("a refining tile, then a failed one, shows on the map", async ({ page }) => {
    // Make it first: the open panel covers that corner of the test window.
    const chamber = page.getByRole("article", { name: CHAMBER });
    await chamber.getByRole("button", { name: "Make it" }).click();
    await mapButton(page).click();
    await expect(altitude(page).getByTestId("radar-refining")).toHaveCount(1);
    await expect(altitude(page).getByText("Failed", { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(altitude(page).getByTestId("radar-refining")).toHaveCount(0);
  });
});
