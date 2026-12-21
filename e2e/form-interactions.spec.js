import { test, expect } from "@playwright/test";

test("workspace forms keep text entry guarded while date and choice controls remain directly usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="calendar"]').click();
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

    const addButtons = page.locator("#view [data-workspace-add]");
    const formCount = await addButtons.count();
    for (let formIndex = 0; formIndex < formCount; formIndex++) {
      await addButtons.nth(formIndex).click();
      const form = page.locator("#workspace-form");
      await expect(form).toBeVisible();

      const noteLabels = await form.locator("textarea").evaluateAll(fields =>
        fields.map(field => field.closest(".workspace-field")?.querySelector("label")?.textContent || "")
          .filter(label => /observaç|anotaç|\\bnotes?\\b/i.test(label))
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
        await expect(menu.locator('[role="option"]:not(:disabled)').first()).toBeVisible();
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
});
