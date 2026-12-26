import { expect } from "@playwright/test";
import { WORKSPACE_PANELS } from "../src/app/workspace-ui.js";
import { getBankingSection } from "../src/app/navigation/module-navigation.js";
import { isBankingHubModule } from "../src/app/navigation/banking-hubs.js";

const MORE_MODULES = new Set(["intelligence","financial-protection","shopping","administration"]);

export async function returnToStart(page) {
  await page.locator("[data-bottom-home]").click();
  await expect(page.locator("#moneta-finance-tabs")).toBeVisible();
}

export async function openGlobalView(page, destination) {
  if (destination === "statement") {
    await returnToStart(page);
    const statement = page.locator('#view [data-bottom-view="statement"]').first();
    await expect(statement).toBeVisible();
    await statement.click();
    return;
  }
  if (destination === "learn" || destination === "settings") {
    await returnToStart(page);
    await page.locator("[data-open-more]").click();
    const action = destination === "learn" ? "[data-open-learning]" : "[data-open-settings]";
    await page.locator("#view " + action).click();
    return;
  }
  throw new Error("Unknown global view: " + destination);
}

export async function navigateToModule(page, moduleId) {
  const section = getBankingSection(moduleId);
  if (!section) throw new Error("No banking section for module: " + moduleId);
  await returnToStart(page);
  if (moduleId === "overview") {
    await expect(page.locator("#view .bank-overview")).toBeVisible();
    return;
  }
  if (MORE_MODULES.has(moduleId)) {
    await page.locator("[data-open-more]").click();
    await page.locator('#view [data-more-module="' + moduleId + '"]').click();
  } else {
    const topTab = page.locator('#moneta-finance-tabs [data-finance-section="' + section.id + '"]');
    await expect(topTab).toBeVisible();
    await topTab.click();
    if (section.id === "accounts" && moduleId !== "vault") {
      const link = page.locator('#view [data-module="' + moduleId + '"]').first();
      if (await link.count()) await link.click();
    } else if (section.id === "planning" && moduleId !== "budget") {
      const link = page.locator('#view [data-module="' + moduleId + '"]').first();
      if (await link.count()) await link.click();
    }
  }
  if (moduleId === "budget") {
    await expect(page.locator("#view .moneta-planning-hub")).toBeVisible();
  } else if (isBankingHubModule(moduleId)) {
    await expect(page.locator("#view .moneta-financial-hub")).toBeVisible();
  } else {
    await expect(page.locator('#view [data-operational-module="' + moduleId + '"]')).toBeVisible();
  }
}

export async function focusWorkspaceCollection(page, collection) {
  const owner = Object.entries(WORKSPACE_PANELS)
    .find(([, panels]) => panels.some(panel => panel.collection === collection))?.[0];
  if (!owner) throw new Error("No operational module owns collection: " + collection);

  if (!isBankingHubModule(owner)) {
    const currentArea = page.locator('#view [data-operational-module="' + owner + '"]');
    if (!(await currentArea.count()) || !(await currentArea.isVisible())) await navigateToModule(page, owner);
  } else {
    const currentHub = page.locator("#view .moneta-financial-hub");
    if (!(await currentHub.count()) || !(await currentHub.isVisible())) await navigateToModule(page, owner);
    const recordsTab = page.locator('#view [data-hub-tab="records"]');
    if (await recordsTab.count()) await recordsTab.click();
  }

  const card = page.locator('[data-workspace-collection="workspace.' + collection + '"]').first();
  await expect(card).toBeVisible();
  return card;
}
