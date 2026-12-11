import { expect, test, type Locator } from "@playwright/test";

/** Design tokens from specs/inlay-spec.md (01. Foundations), as computed colors. */
const TOKENS = {
  obs: "rgb(10, 10, 13)",
  s1: "rgb(26, 26, 29)",
  s2: "rgb(50, 49, 53)",
  ink2: "rgb(168, 168, 168)",
  accent: "rgb(145, 132, 217)",
};

const css = (locator: Locator, property: string) =>
  locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

test.describe("design foundations", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("group", { name: "Act I: The Descent" })).toBeVisible();
  });

  test("loads Geist and Geist Mono", async ({ page }) => {
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('400 14px "Geist Variable"'))).toBe(true);
    expect(await page.evaluate(() => document.fonts.check('500 12px "Geist Mono Variable"'))).toBe(
      true,
    );
    const loaded = await page.evaluate(() =>
      [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
    );
    expect(loaded.join()).toContain("Geist Variable");
    expect(loaded.join()).toContain("Geist Mono Variable");
  });

  test("shows the app chrome: wordmark, inlay name and sync capsule", async ({ page }) => {
    const chrome = page.getByRole("banner");
    await expect(chrome.getByText("Inlay", { exact: true })).toBeVisible();
    await expect(chrome.getByRole("heading", { name: "Descent: concept board" })).toBeVisible();
    await expect(chrome.getByText("Synced to cloud")).toBeVisible();
  });

  test("draws the canvas ground as a dot grid on obsidian", async ({ page }) => {
    const ground = page.getByTestId("canvas-ground");
    expect(await css(ground, "background-color")).toBe(TOKENS.obs);
    expect(await css(ground, "background-image")).toContain("radial-gradient");
  });

  test("puts tiles on the ground ramp with no borders", async ({ page }) => {
    const cluster = page.getByRole("group", { name: "Act I: The Descent" });
    expect(await css(cluster, "background-color")).toBe(TOKENS.s1);
    expect(await css(cluster, "border-top-width")).toBe("0px");
    expect(await css(cluster, "border-top-left-radius")).toBe("12px");
    expect(await css(cluster, "padding-top")).toBe("24px");

    const tile = page.getByRole("article", { name: "Act I: Beats" });
    expect(await css(tile, "background-color")).toBe(TOKENS.s2);
    expect(await css(tile, "border-top-width")).toBe("0px");
    expect(await css(tile, "border-top-left-radius")).toBe("12px");
  });

  test("labels the cluster with its name and tile count", async ({ page }) => {
    const label = page.getByTestId("cluster-label");
    await expect(label).toContainText("Act I: The Descent");
    await expect(label).toContainText("5 tiles");
  });

  test("keeps the type floor: no sans under 14px, no mono under 12px", async ({ page }) => {
    const tooSmall = await page.evaluate(() =>
      [...document.querySelectorAll("body *")]
        .filter(
          (el) =>
            el.childNodes.length &&
            [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()),
        )
        .map((el) => {
          const s = getComputedStyle(el);
          const mono = s.fontFamily.includes("Mono");
          return { text: el.textContent!.trim().slice(0, 30), size: parseFloat(s.fontSize), mono };
        })
        .filter(({ size, mono }) => size < (mono ? 12 : 14)),
    );
    expect(tooSmall).toEqual([]);
  });

  test("colors pills by state: resting in ink-2, refining in accent", async ({ page }) => {
    const tile = page.getByRole("article", { name: "EXT. Shaft Mouth: Dusk" });
    expect(await css(tile.getByText("Resting", { exact: true }), "color")).toBe(TOKENS.ink2);

    await tile.getByRole("button", { name: "Vary" }).click();
    const refining = tile.getByText(/^Refining \d+%$/).first();
    await expect(refining).toBeVisible({ timeout: 20_000 });
    expect(await css(refining, "color")).toBe(TOKENS.accent);
    await expect(page.getByRole("banner").getByText("1 tile refining")).toBeVisible();
  });
});
