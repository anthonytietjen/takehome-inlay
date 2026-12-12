import { expect, test, type Page } from "@playwright/test";

const SHAFT = "EXT. Shaft Mouth: Dusk";
const BEATS = "Act I: Beats";
const CHAMBER = "Chamber: plate 02 (fails once, retry works)";
const CLUSTER = "Act I: The Descent";

const omnibar = (page: Page) => page.getByRole("dialog", { name: "Search" });
const input = (page: Page) => omnibar(page).getByRole("combobox");
const option = (page: Page, name: string | RegExp) => omnibar(page).getByRole("option", { name });
const tile = (page: Page, name: string) => page.getByRole("article", { name });

/** How far an element's centre is from the viewport's centre, in pixels. */
const offCentre = (page: Page, name: string) =>
  tile(page, name).evaluate((el) => {
    const r = el.getBoundingClientRect();
    const v = document.querySelector("[data-testid=canvas-ground]")!.getBoundingClientRect();
    return Math.hypot(
      r.left + r.width / 2 - (v.left + v.width / 2),
      r.top + r.height / 2 - (v.top + v.height / 2),
    );
  });

test.describe("search and teleport", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, SHAFT)).toBeVisible();
  });

  test("⌘K opens the omnibar with focus in it, and Esc closes it", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+k");
    await expect(omnibar(page)).toBeVisible();
    await expect(input(page)).toBeFocused();
    await expect(input(page)).toHaveAttribute("placeholder", "Search or command…");
    await page.keyboard.press("Escape");
    await expect(omnibar(page)).toHaveCount(0);
  });

  test("/ and the header pill open it too", async ({ page }) => {
    await page.keyboard.press("/");
    await expect(omnibar(page)).toBeVisible();
    await page.keyboard.press("Escape");

    await page
      .getByRole("banner")
      .getByRole("button", { name: /Search/ })
      .click();
    await expect(omnibar(page)).toBeVisible();
  });

  test("results are grouped, counted and highlighted", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+k");
    await input(page).fill("shaft");
    await expect(omnibar(page)).toContainText("2 results · 1 cluster");
    await expect(
      omnibar(page).getByRole("group", { name: "Inlays" }).getByRole("option"),
    ).toHaveCount(2);
    await expect(option(page, new RegExp(SHAFT))).toBeVisible();
    // The beats tile matches on its first line, with the match marked.
    const beats = option(page, new RegExp(BEATS));
    await expect(beats).toContainText("line 1");
    await expect(beats.locator("mark")).toHaveText("shaft");
    await expect(
      omnibar(page).getByRole("group", { name: "Clusters" }).getByRole("option"),
    ).toHaveText([new RegExp(`${CLUSTER}.*5 inlays.*Frame cluster`)]);
  });

  test("says so when nothing matches", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+k");
    await input(page).fill("zzzz");
    await expect(omnibar(page)).toContainText("No matches for “zzzz”");
  });

  test("hovering a result rings its tile in place", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+k");
    await input(page).fill("chamber");
    await option(page, new RegExp("Chamber: plate 02")).hover();
    await expect(tile(page, CHAMBER)).toHaveAttribute("data-previewed", "true");
  });

  test("choosing a result flies the camera to the tile and focuses it", async ({ page }) => {
    // Pan away first, so the flight has somewhere to go.
    await page.getByTestId("canvas-ground").focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press("Shift+ArrowLeft");
    await page.keyboard.press("ControlOrMeta+k");
    await input(page).fill("chamber");
    await expect(option(page, /Chamber: plate 02/)).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(option(page, /Chamber: plate 02/)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");

    await expect(omnibar(page)).toHaveCount(0);
    await expect(tile(page, CHAMBER)).toBeFocused();
    await expect.poll(() => offCentre(page, CHAMBER)).toBeLessThan(40);
  });

  test("choosing a cluster frames it whole", async ({ page }) => {
    await page.getByTestId("canvas-ground").focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press("+");
    await page.keyboard.press("ControlOrMeta+k");
    await input(page).fill("descent");
    await omnibar(page)
      .getByRole("option", { name: new RegExp(CLUSTER) })
      .click();
    await expect
      .poll(() =>
        page.getByRole("group", { name: CLUSTER }).evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
        }),
      )
      .toBe(true);
  });

  test("finds tiles laid this session", async ({ page }) => {
    const ground = (await page.getByTestId("canvas-ground").boundingBox())!;
    await page.mouse.click(ground.x + ground.width - 120, ground.y + 140, { button: "right" });
    await page.getByRole("menuitem", { name: "Thought tile" }).click();
    await expect(tile(page, "Untitled note")).toHaveAttribute("data-tile-id", /^new-/);

    await page.keyboard.press("ControlOrMeta+k");
    await input(page).fill("untitled");
    await expect(option(page, /Untitled note/)).toBeVisible();
  });

  test("asks the api, with the query in the url", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+k");
    const asked = page.waitForRequest(
      (r) => r.url().includes("/api/inlays/descent/search") && r.url().includes("q=chamber"),
    );
    await input(page).fill("chamber");
    await asked;
    await expect(option(page, /Chamber: plate 02/)).toBeVisible();
  });

  test("Enter right after typing chooses the first result once it arrives", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+k");
    await input(page).fill("helmet");
    await page.keyboard.press("Enter");
    await expect(omnibar(page)).toHaveCount(0);
    await expect(tile(page, "Helmet lamp: CU")).toBeFocused();
  });

  test("leaves out seeded tiles deleted in this browser", async ({ page }) => {
    await tile(page, "Helmet lamp: CU").focus();
    await page.keyboard.press("Delete");
    await expect(tile(page, "Helmet lamp: CU")).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+k");
    await input(page).fill("helmet");
    await expect(omnibar(page)).toContainText("No matches for “helmet”");
  });

  test("says so when the search request fails, and still lists laid tiles", async ({ page }) => {
    const ground = (await page.getByTestId("canvas-ground").boundingBox())!;
    await page.mouse.click(ground.x + ground.width - 120, ground.y + 140, { button: "right" });
    await page.getByRole("menuitem", { name: "Thought tile" }).click();
    await expect(tile(page, "Untitled note")).toHaveAttribute("data-tile-id", /^new-/);

    await page.route("**/api/inlays/*/search*", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          error: { code: "INTERNAL_ERROR", message: "Something went wrong", requestId: "e2e" },
        }),
      }),
    );
    await page.keyboard.press("ControlOrMeta+k");
    await input(page).fill("untitled");
    await expect(omnibar(page).getByRole("alert")).toContainText("Couldn't search the inlay");
    await expect(option(page, /Untitled note/)).toBeVisible();
  });
});
