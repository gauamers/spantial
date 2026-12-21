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
  await titleLabel.click();
  await expect(titleField).not.toBeFocused();
  await expect(titleField).toHaveAttribute("data-writing-armed", "true");
  await titleLabel.click();
  await expect(titleField).toBeFocused();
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
  await classificationField.locator('.custom-select-option[data-value="essential"]').click();
  await expect(classification).toHaveValue("essential");
});
