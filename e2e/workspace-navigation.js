import { expect } from "@playwright/test";
import { WORKSPACE_PANELS } from "../src/app/workspace-ui.js";

export async function focusWorkspaceCollection(page, collection) {
  const owner = Object.entries(WORKSPACE_PANELS)
    .find(([, panels]) => panels.some(panel => panel.collection === collection))?.[0];

  if (owner) {
    const currentArea = page.locator('#view [data-operational-module="' + owner + '"]');
    if (!(await currentArea.count())) {
      const trigger = page.locator("#menu-toggle");
      if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
      await page.locator('#command-content .command-module-card[data-module="' + owner + '"]').click();
    }
  }

  const card = page.locator('[data-workspace-collection="workspace.' + collection + '"]').first();
  const groupIndex = await card.evaluate(element =>
    element.closest("[data-workspace-section-panel]")?.dataset.workspaceSectionPanel ?? null
  );

  if (groupIndex !== null) {
    const area = card.locator("xpath=ancestor::section[@data-operational-module]");
    const tab = area.locator('[data-workspace-section="' + groupIndex + '"]');
    if (await tab.count() && await tab.getAttribute("aria-pressed") !== "true") await tab.click();
  }

  await expect(card).toBeVisible();
  return card;
}
