import { expect, test } from "@playwright/test";

test("worker demo shows money, earnings, and a form instead of JSON", async ({ page }) => {
  await page.goto("/demo-user");
  await expect(page.getByText("$4201.00")).toBeVisible();
  await page.goto("/earnings");
  await expect(page.getByRole("cell", { name: "uber" }).first()).toBeVisible();
  await page.goto("/memory");
  await expect(page.getByText("Savings goal in cents")).toBeVisible();
  await expect(page.locator("pre")).toHaveCount(0);
});

test("analyst demo shows RiskShield and can open rules", async ({ page }) => {
  await page.goto("/demo-analyst");
  await expect(page.getByRole("heading", { name: "RiskShield" })).toBeVisible();
  await page.goto("/rule-engine");
  await expect(page.getByText("Rapid repeated transfers")).toBeVisible();
});
