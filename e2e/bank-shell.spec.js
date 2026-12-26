import { test, expect } from "@playwright/test";

test("MONETA opens as a manual personal-finance workspace with twenty areas", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/MONETA/);
  await expect(page.getByRole("heading", { name: /Your finances,/ })).toBeVisible();
  await expect(page.locator(".main-balance")).toHaveCount(0);
  await expect(page.locator(".balance-panel > strong")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(page.locator(".primary-nav button")).toHaveCount(3);
  await expect(page.locator(".workspace-link")).toHaveCount(20);
  await expect(page.getByText("MANUAL WORKSPACE", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Income received/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Spending/ })).toBeVisible();
});

test("a client service supports multiple amounts and only becomes income when received", async ({ page }) => {
  await page.goto("/");
  await page.locator('.workspace-link[data-module="clients"]').click();
  await page.getByRole("button", { name: /Add clients/ }).click();

  await page.getByLabel("Client name").fill("Northstar Client");
  await page.getByLabel("Usual amount").fill("25,00");
  await page.getByRole("button", { name: "Save record" }).click();

  await expect(page.getByText("Northstar Client").first()).toBeVisible();
  const serviceForm = page.locator("[data-service-form]");
  await serviceForm.locator('[name="partAmount"]').fill("12,50");
  await serviceForm.getByRole("button", { name: /Add amount/ }).click();
  const parts = serviceForm.locator('[name="partAmount"]');
  await parts.nth(1).fill("7,50");
  await expect(serviceForm.locator("[data-service-total]")).toHaveText("R$ 20,00");
  await serviceForm.locator('[name="details"]').fill("On-site service");
  await serviceForm.getByRole("button", { name: "Save scheduled service" }).click();

  const visit = page.locator(".visit-row").filter({ hasText: "Northstar Client" });
  await expect(visit).toContainText("scheduled");
  await expect(visit).toContainText("R$ 20,00");
  await visit.getByRole("button", { name: "Mark received" }).click();
  await expect(visit).toContainText("paid");

  await page.getByRole("button", { name: "Overview" }).first().click();
  await expect(page.locator(".balance-panel > strong")).toHaveText("R$ 20,00");
});

test("expected income remains a forecast until a receipt is recorded", async ({ page }) => {
  await page.goto("/");
  await page.locator('.workspace-link[data-module="income-sources"]').click();
  await page.getByRole("button", { name: /Add income-sources/ }).click();
  await page.getByLabel("Income source").fill("Expected freelance work");
  await page.getByLabel("Expected amount").fill("450,00");
  await page.getByLabel("Frequency").selectOption("monthly");
  await page.getByLabel("Next expected date").fill("2027-01-15");
  await page.getByRole("button", { name: "Save record" }).click();
  await page.getByRole("button", { name: "Overview" }).first().click();
  await expect(page.locator(".balance-panel > strong")).toHaveText("R$ 0,00");
  await expect(page.getByText("R$ 450,00").first()).toBeVisible();
});
