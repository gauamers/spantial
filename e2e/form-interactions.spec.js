import { test, expect } from "@playwright/test";
import { focusWorkspaceCollection } from "./workspace-navigation.js";

test("workspace forms keep text entry guarded while date and choice controls remain directly usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="calendar"]').click();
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

  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="overview"]').click();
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


test("every workspace form across all 15 modules exposes working choices and calendars", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const modules = [
    "overview", "intelligence", "cashflow", "occasional-income", "income-work",
    "financial-protection", "budget", "commitments", "routines", "calendar",
    "shopping", "vault", "goals-projects", "credit-assets", "administration"
  ];

  for (const moduleId of modules) {
    await page.locator("#menu-toggle").click();
    const moduleCard = page.locator('#command-content .command-module-card[data-module="' + moduleId + '"]');
    await expect(moduleCard).toBeVisible();
    await moduleCard.click();

    const area = page.locator('#view [data-operational-module="' + moduleId + '"]');
    const categoryPanels = area.locator("[data-workspace-section-panel]");
    const categoryButtons = area.locator("[data-workspace-section]");
    const categoryCount = await categoryPanels.count();
    expect(categoryCount, moduleId + " must render at least one operational category").toBeGreaterThan(0);
    for (let categoryIndex = 0; categoryIndex < categoryCount; categoryIndex++) {
      if (categoryIndex > 0) await categoryButtons.nth(categoryIndex).click();
      const addButtons = categoryPanels.nth(categoryIndex).locator("[data-workspace-add]");
      const formCount = await addButtons.count();
      for (let formIndex = 0; formIndex < formCount; formIndex++) {
        await addButtons.nth(formIndex).click();
        const form = page.locator("#workspace-form");
      await expect(form).toBeVisible();

      const noteLabels = await form.locator("textarea").evaluateAll(fields =>
        fields.map(field => field.closest(".workspace-field")?.querySelector("label")?.textContent || "")
          .filter(label => /observaç|anotaç|notes?/i.test(label))
      );
      expect(noteLabels).toEqual([]);

      const writingField = form.locator('[data-writing-locked="true"]').first();
      if (await writingField.count()) {
        await writingField.scrollIntoViewIfNeeded();
        const before = await writingField.boundingBox();
        await writingField.click();
        await expect(writingField).toHaveJSProperty("readOnly", true);
        await writingField.click();
        await expect(writingField).toHaveJSProperty("readOnly", false);
        const after = await writingField.boundingBox();
        expect(Math.abs(after.x - before.x)).toBeLessThan(1);
        expect(Math.abs(after.y - before.y)).toBeLessThan(1);
      }

      const selectTriggers = form.locator(".custom-select-trigger");
      for (let selectIndex = 0; selectIndex < await selectTriggers.count(); selectIndex++) {
        const trigger = selectTriggers.nth(selectIndex);
        await trigger.click();
        const menu = page.locator(".custom-select-menu:visible").last();
        await expect(menu).toBeVisible();
        await expect(menu.locator('[role="option"]').first()).toBeVisible();
        await trigger.press("Escape");
        await expect(menu).toBeHidden();
      }

      const dateDisplays = form.locator(".custom-date-display");
      for (let dateIndex = 0; dateIndex < await dateDisplays.count(); dateIndex++) {
        const display = dateDisplays.nth(dateIndex);
        await display.click();
        const popup = page.locator(".custom-calendar:visible").last();
        await expect(popup).toBeVisible();
        await expect(popup.locator(".calendar-day").first()).toBeVisible();
        await display.press("Escape");
        await expect(popup).toBeHidden();
      }

      const monthDisplays = form.locator(".custom-month-display");
      for (let monthIndex = 0; monthIndex < await monthDisplays.count(); monthIndex++) {
        const display = monthDisplays.nth(monthIndex);
        await display.click();
        const popup = page.locator(".custom-month-calendar:visible").last();
        await expect(popup).toBeVisible();
        await expect(popup.locator(".calendar-month").first()).toBeVisible();
        await display.press("Escape");
        await expect(popup).toBeHidden();
      }

        await page.locator("#workspace-close").click();
        await expect(form).toBeHidden();
      }
    }
  }
});


test("the first tap expires after three seconds and restores the original button state", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="calendar"]').click();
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
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="income-work"]').click();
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
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="income-work"]').click();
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
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="income-work"]').click();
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
