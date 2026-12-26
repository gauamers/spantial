import { test, expect } from "@playwright/test";

test("MONETA opens as a manual personal-finance workspace with twenty-four areas", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/MONETA/);
  await expect(page.getByRole("heading", { name: /Your finances,/ })).toBeVisible();
  await expect(page.locator(".main-balance")).toHaveCount(0);
  await expect(page.locator(".balance-panel > strong")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(page.locator(".primary-nav button")).toHaveCount(4);
  await expect(page.locator(".workspace-link")).toHaveCount(24);
  await expect(page.getByText("MANUAL WORKSPACE", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Income received/ })).toBeVisible();
  await expect(page.locator("button.quick-action.negative")).toBeVisible();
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
  await expect(serviceForm.locator('[name="partAmount"]')).toHaveValue("25,00");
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
  await page.getByRole("button", { name: /Add income sources/ }).click();
  await page.getByLabel("Income source", { exact: true }).fill("Expected freelance work");
  await page.getByLabel("Expected amount").fill("450,00");
  await page.getByLabel("Frequency").selectOption("monthly");
  await page.getByLabel("Next expected date").fill("2027-01-15");
  await page.getByRole("button", { name: "Save record" }).click();
  await page.getByRole("button", { name: "Overview" }).first().click();
  await expect(page.locator(".balance-panel > strong")).toHaveText("R$ 0,00");
  await expect(page.getByText("R$ 450,00").first()).toBeVisible();
});

test("the service calculator adds multiple line items and saves a quote", async ({ page }) => {
  await page.goto("/");
  await page.locator('.workspace-link[data-module="work-calculator"]').click();
  const form = page.locator("[data-quote-form]");
  await form.locator('[name="name"]').fill("Monthly website support");
  await form.locator('[name="unitPrice"]').fill("100,00");
  await form.locator('[name="quantity"]').fill("2");
  await page.getByRole("button", { name: /Add another item/ }).click();
  const lines = form.locator(".quote-line");
  await expect(lines).toHaveCount(2);
  await lines.nth(1).locator('[name="unitPrice"]').fill("50,00");
  await lines.nth(1).locator('[name="quantity"]').fill("1");
  await form.locator('[name="costs"]').fill("20,00");
  await form.locator('[name="margin"]').fill("10");
  await expect(form.locator("[data-quote-total]")).toHaveText("R$ 297,00");
  await form.getByRole("button", { name: "Save quote" }).click();
  await expect(page.locator(".quote-saved-row")).toContainText("Monthly website support");
});

test("a second currency profile has its own ledger and can be switched", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Profiles", exact: true }).click();
  const form = page.locator("[data-create-profile-form]");
  await form.locator('[name="currency"]').selectOption("CAD");
  await form.locator('[name="name"]').fill("Canada household");
  await form.getByRole("button", { name: /Create profile/ }).click();
  await expect(page.locator(".profile-chip")).toContainText("CAD");
  await expect(page.getByRole("heading", { name: /Your finances,/ })).toBeVisible();
  await page.getByRole("button", { name: "Profiles", exact: true }).click();
  await expect(page.locator(".profile-card")).toHaveCount(2);
  await page.getByRole("button", { name: /Switch to profile/ }).click();
  await expect(page.locator(".profile-chip")).toContainText("BRL");
});

test("household roster supports seven named people including the owner", async ({ page }) => {
  await page.goto("/");
  await page.locator('.workspace-link[data-module="household"]').click();
  const form = page.locator("[data-member-form]");
  await form.locator('[name="name"]').fill("Alex");
  await form.getByRole("button", { name: /Add member/ }).click();
  await expect(page.locator(".household-member-card")).toHaveCount(2);
  await expect(page.locator(".module-heading")).toContainText("2 / 7 MEMBERS");
});

test("grocery prices feed shopping totals and a single confirmed expense", async ({ page }) => {
  await page.goto("/");
  await page.locator('.workspace-link[data-module="groceries"]').click();

  const productForm = page.locator("[data-grocery-product-form]");
  await productForm.locator('[name="name"]').fill("Jasmine rice");
  await productForm.locator('[name="brandLabel"]').fill("House label");
  await productForm.locator('[name="packageQuantity"]').fill("5");
  await productForm.locator('[name="packageUnit"]').selectOption("kg");
  await productForm.locator('[name="price"]').fill("25,00");
  await productForm.locator('[name="store"]').fill("North Market");
  await productForm.locator('[name="expectedMonthlyPacks"]').fill("2");
  await productForm.locator('[name="essential"]').check();
  await productForm.getByRole("button", { name: "Save product" }).click();
  await expect(page.locator(".product-price-row")).toContainText("Jasmine rice");

  const listForm = page.locator("[data-grocery-list-form]");
  await listForm.locator('[name="name"]').fill("Weekly groceries");
  await listForm.locator('[name="store"]').fill("North Market");
  await listForm.getByRole("button", { name: /Create list/ }).click();

  const itemForm = page.locator("[data-grocery-item-form]");
  await itemForm.locator('[name="productId"]').selectOption({ label: "Jasmine rice · House label" });
  await itemForm.locator('[name="quantity"]').fill("2");
  await itemForm.locator('[name="unitPrice"]').fill("25,00");
  await itemForm.getByRole("button", { name: /Add item/ }).click();

  const card = page.locator(".shopping-list-card").filter({ hasText: "Weekly groceries" });
  await expect(card).toContainText("R$ 50,00");
  await card.getByRole("button", { name: "Bought" }).click();
  await card.getByRole("button", { name: /Complete purchase/ }).click();
  await expect(page.locator(".completed-shopping-list")).toContainText("Weekly groceries");

  await page.getByRole("button", { name: "Overview" }).first().click();
  await expect(page.locator(".balance-panel > strong")).toHaveText("R$ 50,00");
});

test("currency intelligence distinguishes conversion rates from national price levels", async ({ page }) => {
  await page.goto("/");
  await page.locator('.workspace-link[data-module="currency-intelligence"]').click();
  await expect(page.getByRole("heading", { name: /Currency and purchasing-power intelligence/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /World Bank indicator/ })).toBeVisible();
  await expect(page.getByText(/Exchange rates measure currency conversion/i)).toBeVisible();
});
