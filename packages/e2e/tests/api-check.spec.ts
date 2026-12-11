import { expect, test } from "@playwright/test";

test("the client reaches the api through a real browser", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Inlay" })).toBeVisible();

  await page.getByRole("button", { name: "Check api connection" }).click();

  const status = page.getByRole("status");
  await expect(status.getByText("Connected")).toBeVisible();
  await expect(status.getByText("Hello from the Inlay api")).toBeVisible();
});
