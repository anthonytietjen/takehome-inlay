import { expect, test, type Page, type Request } from "@playwright/test";

const BEATS = "Act I: Beats";
const HELMET = "Helmet lamp: CU";
const CHAMBER = "Chamber: plate 02 (fails once, retry works)";

const tile = (page: Page, name: string) => page.getByRole("article", { name });
const box = async (page: Page, name: string) => (await tile(page, name).boundingBox())!;

/** Collects the api edit requests the page sends, as "METHOD /path". */
function recordEdits(page: Page) {
  const sent: string[] = [];
  page.on("request", (r: Request) => {
    const url = new URL(r.url());
    if (
      r.method() !== "GET" &&
      /\/api\/(tiles|links|comments|inlays\/[^/]+\/(links|comments))/.test(url.pathname)
    )
      sent.push(`${r.method()} ${url.pathname}`);
  });
  return sent;
}

async function dragChamber(page: Page, dx: number, dy: number) {
  const b = await box(page, CHAMBER);
  await page.mouse.move(b.x + 40, b.y + 14);
  await page.mouse.down();
  await page.mouse.move(b.x + 40 + dx, b.y + 14 + dy, { steps: 10 });
  await page.mouse.up();
}

test.describe("edits reach the api", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(tile(page, CHAMBER)).toBeVisible();
  });

  test("moving a cluster sends a PATCH for each of its tiles", async ({ page }) => {
    const sent = recordEdits(page);
    await tile(page, BEATS).focus();
    await page.keyboard.press("Shift+ArrowDown");
    await expect.poll(() => sent.filter((s) => s.startsWith("PATCH /api/tiles/")).length).toBe(5);
    expect(sent).toContain("PATCH /api/tiles/act-1-beats");
  });

  test("delete sends DELETE, and Undo sends restore", async ({ page }) => {
    const sent = recordEdits(page);
    await tile(page, HELMET).focus();
    await page.keyboard.press("Delete");
    await expect.poll(() => sent).toContain("DELETE /api/tiles/helmet-lamp-cu");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(tile(page, HELMET)).toBeVisible();
    await expect.poll(() => sent).toContain("POST /api/tiles/helmet-lamp-cu/restore");
  });

  test("linking sends POST, and Undo cuts it with DELETE", async ({ page }) => {
    const sent = recordEdits(page);
    await tile(page, BEATS).focus();
    await page.keyboard.press("l");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect.poll(() => sent).toContain("POST /api/inlays/descent/links");
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => sent.some((s) => s.startsWith("DELETE /api/links/link-"))).toBe(true);
  });

  test("a comment sends POST, a reply posts a message, resolving sends PATCH", async ({ page }) => {
    const sent = recordEdits(page);
    const ground = (await page.getByTestId("canvas-ground").boundingBox())!;
    await page.mouse.click(ground.x + ground.width - 200, ground.y + 140, { button: "right" });
    await page.getByRole("menuitem", { name: "Comment" }).click();
    await page.keyboard.type("Check the mist");
    await page.keyboard.press("Enter");
    await expect.poll(() => sent).toContain("POST /api/inlays/descent/comments");

    await page.keyboard.type("And the lamp");
    await page.keyboard.press("Enter");
    await expect
      .poll(() => sent.some((s) => /^POST \/api\/comments\/comment-[a-z0-9]+\/messages$/.test(s)))
      .toBe(true);

    await page.getByRole("button", { name: /Resolve/ }).click();
    await expect
      .poll(() => sent.some((s) => /^PATCH \/api\/comments\/comment-/.test(s)))
      .toBe(true);
  });

  test("a move the api refuses springs back, with the reason", async ({ page }) => {
    await page.route("**/api/tiles/*", (route) =>
      route.request().method() === "PATCH"
        ? route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({
              error: { code: "NOT_FOUND", message: "No tile with that id", requestId: "e2e" },
            }),
          })
        : route.continue(),
    );
    const before = await box(page, CHAMBER);
    await dragChamber(page, 0, 90);
    await expect(page.getByRole("alert")).toContainText(
      "Couldn't save the move. No tile with that id",
    );
    await expect.poll(async () => (await box(page, CHAMBER)).y).toBeCloseTo(before.y, 0);
  });

  test("offline, a move is kept in the browser", async ({ page, context }) => {
    const before = await box(page, CHAMBER);
    await context.setOffline(true);
    await dragChamber(page, 0, 90);
    await page.waitForTimeout(300);
    expect((await box(page, CHAMBER)).y).toBeGreaterThan(before.y + 60);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await context.setOffline(false);
  });
});
