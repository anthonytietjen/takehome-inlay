import { expect, test, type Locator } from "@playwright/test";

const filterOf = (locator: Locator) =>
  locator.evaluate((el) => getComputedStyle(el).getPropertyValue("filter"));

test.describe("tile chassis", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("group", { name: "Act I: The Descent" })).toBeVisible();
  });

  test("the Deck tile shows the drift dial, sliders and grade", async ({ page }) => {
    const deck = page.getByRole("article", { name: "Cluster Deck: Act I grade" });
    await expect(deck.getByRole("meter", { name: "Creative drift" })).toHaveAttribute(
      "aria-valuenow",
      "0.42",
    );
    await expect(deck.getByText(".42", { exact: true })).toBeVisible();
    for (const [name, value] of [
      ["Density", "0.6"],
      ["Grain", "0.35"],
      ["Mist", "0.7"],
    ]) {
      await expect(deck.getByRole("slider", { name })).toHaveValue(value);
    }
    const grade = deck.getByRole("radiogroup", { name: "Grade" });
    await expect(grade.getByRole("radio", { name: "Sodium" })).toBeChecked();
  });

  test("changing the grade re-grades the cluster's images live, not floating tiles", async ({
    page,
  }) => {
    const deck = page.getByRole("article", { name: "Cluster Deck: Act I grade" });
    const shaft = page
      .getByRole("article", { name: "EXT. Shaft Mouth: Dusk" })
      .getByTestId("plate-image");
    const helmet = page
      .getByRole("article", { name: "Helmet lamp: CU" })
      .getByTestId("plate-image");
    expect(await filterOf(shaft)).toContain("sepia");

    await deck.getByText("Silver", { exact: true }).click();
    await expect(deck.getByRole("radio", { name: "Silver" })).toBeChecked();
    await expect.poll(() => filterOf(shaft)).toContain("grayscale(1)");
    await expect.poll(() => filterOf(helmet)).toContain("grayscale(1)");

    const chamber = page.getByRole("article", {
      name: "Chamber: plate 02 (fails once, retry works)",
    });
    expect(await filterOf(chamber.getByTestId("plate"))).toBe("none");
  });

  test("moving a slider changes the cluster's images", async ({ page }) => {
    const deck = page.getByRole("article", { name: "Cluster Deck: Act I grade" });
    const shaft = page
      .getByRole("article", { name: "EXT. Shaft Mouth: Dusk" })
      .getByTestId("plate-image");
    const before = await filterOf(shaft);

    const density = deck.getByRole("slider", { name: "Density" });
    await density.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(density).toHaveValue("0.62");
    await expect.poll(() => filterOf(shaft)).not.toBe(before);
  });

  test("the large image tile shows prompt, chips, actions and variation key", async ({ page }) => {
    const tile = page.getByRole("article", { name: "EXT. Shaft Mouth: Dusk" });
    await expect(tile).toContainText(
      "a mining shaft mouth at dusk, one sodium lamp, volumetric mist",
    );
    await expect(tile.getByText("35mm Film", { exact: true })).toBeVisible();
    await expect(tile.getByText("+3", { exact: true })).toBeVisible();
    await expect(tile.getByRole("button", { name: "Vary" })).toBeEnabled();
    await expect(tile.getByRole("button", { name: "Upscale" })).toBeDisabled();
    await expect(tile.getByRole("button", { name: "Fork" })).toBeDisabled();
    await expect(tile).toContainText("Variation key 4471");
  });

  test("a refining plate shows the scanning beam", async ({ page }) => {
    const tile = page.getByRole("article", { name: "Helmet lamp: CU" });
    await tile.getByRole("button", { name: "Vary" }).click();
    await expect(tile.getByTestId("scan-beam")).toBeVisible({ timeout: 20_000 });
    await expect(tile.getByText("Resting", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(tile.getByTestId("scan-beam")).toHaveCount(0);
  });
});
