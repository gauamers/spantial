import { test, expect } from "@playwright/test";

test("the empty MONETA banking shell shows only the account balance", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/MONETA/);
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(page.locator(".nav-item")).toHaveCount(3);
  await expect(page.locator(".nav-item.active")).toContainText("Home");
  await expect(page.locator(".nav-item").nth(1)).toContainText("Accounts");
  await expect(page.locator(".nav-item").nth(2)).toContainText("Planning");
  await expect(page.getByRole("button", { name: "More, settings area" })).toBeVisible();
  await expect(page.getByRole("region", { name: "ACCOUNT BALANCE" })).toBeVisible();
  await expect(page.getByText("R$ 0,00", { exact: true })).toBeVisible();
  await expect(page.locator("form, input, select, textarea, [data-transaction], [data-account-record]")).toHaveCount(0);
  await expect(page.locator("script")).toHaveCount(0);
});

test("the banking shell remains legible on a narrow mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(page.getByText("R$ 0,00", { exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});
