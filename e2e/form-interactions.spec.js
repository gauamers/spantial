import { test, expect } from "@playwright/test";
import { navigateToModule, focusWorkspaceCollection } from "./workspace-navigation.js";
import { WORKSPACE_PANELS } from "../src/app/workspace-panels.js";

test("workspace forms keep text entry guarded while date and choice controls remain directly usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await navigateToModule(page, "calendar");
  await focusWorkspaceCollection(page, "schoolCalendarItems");
  await page.locator('[data-workspace-add="workspace.schoolCalendarItems"]').click();

  const calendarForm = page.locator("#workspace-form");
  await expect(calendarForm).toBeVisible();
  await expect(page.locator("#workspace-close")).toBeFocused();
  const titleField = calendarForm.locator('input[name="title"]');
  const titleLabel = calendarForm.locator('label[for="workspace-field-title"]');
  await titleField.scrollIntoViewIfNeeded();
  const originalBox = await titleField.boundingBox();
  await expect(titleField).toHaveJSProperty("readOnly", true);
  await titleLabel.click();
  await expect(titleField).not.toBeFocused();
  await expect(titleField).toHaveAttribute("data-writing-armed", "true");
  await expect(titleField).toHaveJSProperty("readOnly", true);
  await titleLabel.click();
  await expect(titleField).toBeFocused();
  await expect(titleField).toHaveJSProperty("readOnly", false);
  const unlockedBox = await titleField.boundingBox();
  expect(Math.abs(unlockedBox.x - originalBox.x)).toBeLessThan(1);
  expect(Math.abs(unlockedBox.y - originalBox.y)).toBeLessThan(1);
  await titleField.blur();

  const dateDisplay = calendarForm.locator(".custom-date-display").first();
  await dateDisplay.click();
  const calendarPopup = page.locator(".custom-calendar").last();
  await expect(calendarPopup).toBeVisible();
  await calendarPopup.locator(".calendar-day").first().click();
  await expect(calendarForm.locator('input[name="date"]')).not.toHaveValue("");

  await page.locator("#workspace-close").click();
  await page.locator("#workspace-discard-changes").click();

  await navigateToModule(page, "overview");
  await focusWorkspaceCollection(page, "lifeAdminChecklist");
  await page.locator('[data-workspace-add="workspace.lifeAdminChecklist"]').click();

  const checklistForm = page.locator("#workspace-form");
  const classification = checklistForm.locator('select[name="checklistTags"]');
  await expect(classification).toHaveCount(1);
  await expect(checklistForm.locator('.workspace-field:has(select[name="checklistTags"]) input[type="checkbox"]')).toHaveCount(0);

  const classificationField = classification.locator("xpath=..");
  await classificationField.locator(".custom-select-trigger").click();
  await expect(classificationField.locator(".custom-select-menu")).toBeVisible();
  await expect(classificationField.locator('.custom-select-option:not(:disabled)').first()).toBeVisible();
  await classificationField.locator('.custom-select-option[data-value="essential"]').click();
  await expect(classification).toHaveValue("essential");
});


test("every banking centre exposes its record types through the contextual picker", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const modules = Object.keys(WORKSPACE_PANELS).filter(moduleId => moduleId !== "overview");

  for (const moduleId of modules) {
    const panel = (WORKSPACE_PANELS[moduleId] || [])[0];
    if (!panel) continue;
    const picker = await focusWorkspaceCollection(page, panel.collection);
    await picker.locator('[data-workspace-add="workspace.' + panel.collection + '"]').click();
    const form = page.locator("#workspace-form");
    await expect(form, moduleId + " must open its selected record form").toBeVisible();
    await expect(form.locator(".workspace-field")).toHaveCount(panel.fields.length);
    const select = form.locator(".custom-select-trigger").first();
    if (await select.count()) {
      await select.click();
      const menu = page.locator(".custom-select-menu:visible").last();
      await expect(menu).toBeVisible();
      await expect(menu.locator('[role="option"]').first()).toBeVisible();
      await select.press("Escape");
      await expect(menu).toBeHidden();
    }
    const date = form.locator(".custom-date-display").first();
    if (await date.count()) {
      await date.click();
      const calendar = page.locator(".custom-calendar:visible").last();
      await expect(calendar).toBeVisible();
      await expect(calendar.locator(".calendar-day").first()).toBeVisible();
      await date.press("Escape");
      await expect(calendar).toBeHidden();
    }
    await page.locator("#workspace-close").click();
    await expect(form).toBeHidden();
  }
});


test("core financial forms open as compact banking modals without replacing the centre", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await navigateToModule(page, "cashflow");
  await page.locator('#view [data-hub-tab="records"]').click();
  await page.locator('#view [data-open-record-picker="cashflow"]').click();
  await page.locator('#record-picker-dialog [data-record-picker-action="cashflow"]').click();
  await expect(page.locator("#record-form-modal")).toBeVisible();
  await expect(page.locator("#record-form")).toBeVisible();
  await expect(page.locator('#view [data-record-register="cashflow"]')).toBeVisible();
  await expect(page.locator("#record-form-modal .sp-modal-dialog")).toBeVisible();
  await page.locator("#close-modal").click();
  await expect(page.locator("#record-form-modal")).toBeHidden();
  await expect(page.locator('#view [data-record-register="cashflow"]')).toBeVisible();
});

test("the contextual record picker searches immediately and opens the selected record's own form", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const picker = await focusWorkspaceCollection(page, "marketProducts");
  const search = picker.locator("[data-record-picker-search]");
  await expect(search).toHaveJSProperty("readOnly", false);
  await search.fill("product");
  const option = picker.locator('[data-workspace-add="workspace.marketProducts"]');
  await expect(option).toBeVisible();
  await option.click();
  const form = page.locator("#workspace-form");
  await expect(form).toBeVisible();
  await expect(form.locator('input[name="name"]')).toBeVisible();
  await expect(form.locator('input[name="unit"]')).toHaveCount(0);
  await expect(form.locator(".workspace-field")).toHaveCount(WORKSPACE_PANELS.shopping.find(panel => panel.collection === "marketProducts").fields.length);
});

test("the first tap expires after three seconds and restores the original button state", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await navigateToModule(page, "calendar");
  await focusWorkspaceCollection(page, "schoolCalendarItems");
  await page.locator('[data-workspace-add="workspace.schoolCalendarItems"]').click();

  const form = page.locator("#workspace-form");
  const title = form.locator('input[name="title"]');
  const originalPlaceholder = await title.getAttribute("placeholder");
  await title.click();
  await expect(title).toHaveAttribute("data-writing-armed", "true");
  await expect(title).toHaveAttribute("placeholder", "Toque novamente para escrever");

  await page.clock.fastForward(2999);
  await expect(title).toHaveAttribute("data-writing-armed", "true");
  await page.clock.fastForward(2);
  await expect(title).not.toHaveAttribute("data-writing-armed", "true");
  await expect(title).toHaveAttribute("data-writing-locked", "true");
  await expect(title).toHaveJSProperty("readOnly", true);
  await expect(title).toHaveAttribute("placeholder", originalPlaceholder);
});

test("an unlocked field relocks after twenty seconds without writing", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await navigateToModule(page, "income-work");
  await focusWorkspaceCollection(page, "jobOffers");
  await page.locator('[data-workspace-add="workspace.jobOffers"]').click();

  const form = page.locator("#workspace-form");
  const company = form.locator('input[name="company"]');
  await company.click();
  await company.click();
  await expect(company).toBeFocused();
  await expect(company).toHaveJSProperty("readOnly", false);

  await page.clock.fastForward(19999);
  await expect(company).toHaveJSProperty("readOnly", false);
  await page.clock.fastForward(2);
  await expect(company).toHaveJSProperty("readOnly", true);
  await expect(company).toHaveAttribute("data-writing-locked", "true");
  await expect(company).not.toHaveAttribute("data-writing-active", "true");
  await expect(company).not.toBeFocused();
});

test("typing refreshes the inactivity timer instead of interrupting active writing", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await navigateToModule(page, "income-work");
  await focusWorkspaceCollection(page, "jobOffers");
  await page.locator('[data-workspace-add="workspace.jobOffers"]').click();

  const company = page.locator('#workspace-form input[name="company"]');
  await company.click();
  await company.click();
  await page.clock.fastForward(15000);
  await company.fill("Mercado Central");
  await page.clock.fastForward(15000);
  await expect(company).toHaveJSProperty("readOnly", false);
  await expect(company).toHaveValue("Mercado Central");
  await page.clock.fastForward(5001);
  await expect(company).toHaveJSProperty("readOnly", true);
  await expect(company).toHaveAttribute("data-writing-locked", "true");
  await expect(company).toHaveValue("Mercado Central");
});

test("rapid field switching never leaves stale fields permanently unlocked or armed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await navigateToModule(page, "income-work");
  await focusWorkspaceCollection(page, "jobOffers");
  await page.locator('[data-workspace-add="workspace.jobOffers"]').click();

  const form = page.locator("#workspace-form");
  const company = form.locator('input[name="company"]');
  const role = form.locator('input[name="role"]');

  await company.click();
  await expect(company).toHaveAttribute("data-writing-armed", "true");
  await role.click();
  await expect(company).toHaveAttribute("data-writing-locked", "true");
  await expect(company).not.toHaveAttribute("data-writing-armed", "true");
  await expect(role).toHaveAttribute("data-writing-armed", "true");

  await role.click();
  await expect(role).toHaveJSProperty("readOnly", false);
  await company.click();
  await expect(role).toHaveJSProperty("readOnly", true);
  await expect(role).toHaveAttribute("data-writing-locked", "true");
  await expect(company).toHaveAttribute("data-writing-armed", "true");

  await company.click();
  await expect(company).toHaveJSProperty("readOnly", false);
  const detachedCompany = await company.elementHandle();
  await page.locator("#workspace-close").click();
  await expect(form).toHaveCount(0);
  await expect.poll(() => detachedCompany.evaluate(field => field.readOnly)).toBe(true);
  await page.waitForTimeout(25);
});
