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
  await page.screenshot({ path: "../docs/evidence/v5/riskshield.png" });
  await page.goto("/rule-engine");
  await expect(page.getByText("Rapid repeated transfers")).toBeVisible();
  await page.goto("/fraud-alerts");
  await expect(page.getByRole("heading", { name: "Fraud alerts" })).toBeVisible();
  await page.goto("/aml-monitoring");
  await expect(page.getByText("100%")).toBeVisible();
});

test("dashboard stays wide after leaving the demo route", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 800 });
  await page.goto("/demo-user");
  await expect(page.getByText("$4201.00")).toBeVisible();
  await page.screenshot({ path: "../docs/evidence/v5/demo-user.png" });
  const before = await page.locator(".main-content").boundingBox();
  await page.goto("/app");
  await expect(page.getByText("$4201.00")).toBeVisible();
  await expect(page.locator("header")).toContainText("Worker workspace");
  await expect(page.locator("header")).not.toContainText("Not a LEADS product");
  await page.screenshot({ path: "../docs/evidence/v5/app-sidebar-open.png" });
  const after = await page.locator(".main-content").boundingBox();
  expect(after?.width ?? 0).toBeGreaterThan(800);
  expect(Math.abs((after?.width ?? 0) - (before?.width ?? 0))).toBeLessThan(40);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.screenshot({ path: "../docs/evidence/v5/app-sidebar-hidden.png" });
  const collapsed = await page.locator(".main-content").boundingBox();
  expect(collapsed?.width ?? 0).toBeGreaterThan((after?.width ?? 0) + 100);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Earnings" }).click();
  await expect(page.getByRole("cell", { name: "uber" }).first()).toBeVisible();
  await expect(page.getByText("$loading")).toHaveCount(0);
  await page.goto("/earnings");
  await page.screenshot({ path: "../docs/evidence/v5/earnings.png" });
  await page.goto("/docs");
  await page.screenshot({ path: "../docs/evidence/v5/docs.png" });
  await expect(page.getByText("Getting started")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Phase 1 — Foundation" })).toBeVisible();
});

test("public landing does not use the analyst sidebar", async ({ page }) => {
  await page.goto("/");
  await page.screenshot({ path: "../docs/evidence/v5/landing.png" });
  await expect(page.getByRole("heading", { name: /Work smarter/i })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(0);
});

test("layout holds across widths, theme, and language", async ({ page }) => {
  await page.goto("/demo-user");
  await expect(page.getByText("$4201.00")).toBeVisible();
  for (const width of [320, 375, 768, 1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/app");
    await expect(page.getByText("$4201.00")).toBeVisible();
    const box = await page.locator(".main-content").boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(width >= 768 ? width - 280 : width * 0.85);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    const cards = page.locator(".kpi-card");
    const count = await cards.count();
    expect(count).toBeGreaterThan(0);
    for (let index = 0; index < count; index += 1) {
      const card = await cards.nth(index).boundingBox();
      expect(card?.width ?? 0).toBeGreaterThan(80);
      expect((card?.x ?? 0) + (card?.width ?? 0)).toBeLessThanOrEqual(width + 1);
    }
    if (width >= 1024) {
      const chart = await page.locator(".recharts-wrapper").first().boundingBox();
      expect(chart?.width ?? 0).toBeGreaterThan(200);
      expect(chart?.height ?? 0).toBeGreaterThan(80);
    }
    if (width === 375) await page.screenshot({ path: "../docs/evidence/v5/mobile-dashboard.png" });
  }
  await page.setViewportSize({ width: 1366, height: 800 });
  await page.getByRole("button", { name: "Theme" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByText("$4201.00")).toBeVisible();
  await page.getByLabel("Language").selectOption("bn");
  await expect(page.getByRole("link", { name: "আয়" })).toBeVisible();
  await page.getByLabel("ভাষা").selectOption("es");
  await expect(page.getByRole("link", { name: "Ingresos" })).toBeVisible();
  await page.screenshot({ path: "../docs/evidence/v5/spanish-dark.png" });
  await page.goto("/docs/detectra");
  await expect(page.getByRole("heading", { name: "Detectra concept alignment" })).toBeVisible();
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
