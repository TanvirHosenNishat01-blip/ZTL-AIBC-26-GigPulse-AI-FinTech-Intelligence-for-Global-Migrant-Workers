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
  await page.getByRole("button", { name: /Normal payout/ }).click();
  await expect(page.getByText(/Fraud probability/)).toBeVisible();
  await page.goto("/rule-engine");
  await expect(page.getByText("Rapid repeated transfers")).toBeVisible();
  await page.goto("/fraud-alerts");
  await expect(page.getByRole("heading", { name: "Fraud alerts" })).toBeVisible();
  await page.goto("/aml-monitoring");
  await expect(page.getByText("100%")).toBeVisible();
});

test("public landing does not use the analyst sidebar", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Work smarter/i })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(0);
});

test("case decision persists after reload", async ({ page, request }) => {
  await page.goto("/demo-analyst");
  await expect(page.getByRole("heading", { name: "RiskShield" })).toBeVisible();
  const token = await page.evaluate(() => JSON.parse(sessionStorage.getItem("gigpulse-session") || "{}").access_token as string);
  const alerts = await request.get("http://127.0.0.1:8000/api/v1/alerts", { headers: { Authorization: `Bearer ${token}` } });
  const first = (await alerts.json()).items[0];
  const created = await request.post("http://127.0.0.1:8000/api/v1/cases", { headers: { Authorization: `Bearer ${token}` }, data: { alert_id: first.id, title: "Playwright investigation" } });
  expect(created.ok()).toBeTruthy();
  const caseId = (await created.json()).id;
  const note = await request.post(`http://127.0.0.1:8000/api/v1/cases/${caseId}/notes`, { headers: { Authorization: `Bearer ${token}` }, data: { body: "Reviewed the synthetic event." } });
  expect(note.ok()).toBeTruthy();
  const reviewed = await request.patch(`http://127.0.0.1:8000/api/v1/cases/${caseId}`, { headers: { Authorization: `Bearer ${token}` }, data: { status: "under_review", decision: "Review started." } });
  expect(reviewed.ok()).toBeTruthy();
  const closed = await request.patch(`http://127.0.0.1:8000/api/v1/cases/${caseId}`, { headers: { Authorization: `Bearer ${token}` }, data: { status: "false_positive", decision: "Legitimate synthetic activity." } });
  expect(closed.ok()).toBeTruthy();
  await page.goto("/cases");
  await expect(page.getByRole("button", { name: "Playwright investigation" }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Playwright investigation" }).first()).toBeVisible();
});
