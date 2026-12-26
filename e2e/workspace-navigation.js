import { expect } from "@playwright/test";
import { WORKSPACE_PANELS } from "../src/app/workspace-ui.js";
import { getBankingSection } from "../src/app/navigation/module-navigation.js";

export async function returnToStart(page) {
  await page.locator("[data-bottom-home]").click();
  await expect(page.locator("#moneta-finance-tabs")).toBeVisible();
}

export async function openGlobalView(page, destination) {
  const headerControl = {
    statement: "#statement-open",
    learn: "#learning-open",
    settings: "#settings-open"
  }[destination];
  if (!headerControl) throw new Error("Unknown global view: " + destination);
  const control = page.locator(headerControl);
  if (await control.isVisible()) await control.click();
  else await page.locator('#mobile-bottom-navigation [data-bottom-view="' + destination + '"]').click();
}

export async function navigateToModule(page, moduleId) {
  const section = getBankingSection(moduleId);
  if (!section) throw new Error("No banking section for module: " + moduleId);
  await returnToStart(page);
  if (moduleId === "overview") {
    await expect(page.locator("#view .bank-overview")).toBeVisible();
    return;
  }
  const topTab = page.locator('#moneta-finance-tabs [data-finance-section="' + section.id + '"]');
  await expect(topTab).toBeVisible();
  await topTab.click();
  const contextualTab = page.locator('#moneta-finance-subnav [data-module="' + moduleId + '"]');
  if (await contextualTab.count()) await contextualTab.click();
  await expect(page.locator('#view [data-operational-module="' + moduleId + '"]')).toBeVisible();
}

export async function focusWorkspaceCollection(page, collection) {
  const owner = Object.entries(WORKSPACE_PANELS)
    .find(([, panels]) => panels.some(panel => panel.collection === collection))?.[0];
  if (!owner) throw new Error("No operational module owns collection: " + collection);

  const currentArea = page.locator('#view [data-operational-module="' + owner + '"]');
  if (!(await currentArea.count()) || !(await currentArea.isVisible())) await navigateToModule(page, owner);

  const card = page.locator('[data-workspace-collection="workspace.' + collection + '"]').first();
  const groupIndex = await card.evaluate(element =>
    element.closest("[data-workspace-section-panel]")?.dataset.workspaceSectionPanel ?? null
  );
  if (groupIndex !== null) {
    const area = card.locator("xpath=ancestor::section[@data-operational-module]");
    const tab = area.locator('[data-workspace-section="' + groupIndex + '"]');
    if (await tab.count() && await tab.getAttribute("aria-expanded") !== "true") await tab.click();
  }
  await expect(card).toBeVisible();
  return card;
}
