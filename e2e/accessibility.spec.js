import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { navigateToModule, focusWorkspaceCollection, openGlobalView } from "./workspace-navigation.js";

const WCAG_TAGS = [
  "wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"
];

async function auditSurface(page, testInfo, surface) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const violations = results.violations.map(item => ({
    id: item.id,
    impact: item.impact,
    description: item.description,
    help: item.help,
    helpUrl: item.helpUrl,
    nodes: item.nodes.map(node => ({
      target: node.target,
      summary: node.failureSummary
    }))
  }));
  await testInfo.attach("wcag-2.2-aa-" + surface + ".json", {
    body: JSON.stringify({
      engine: testInfo.project.name,
      surface,
      tags: WCAG_TAGS,
      passes: results.passes.length,
      incomplete: results.incomplete.length,
      violations
    }, null, 2),
    contentType: "application/json"
  });
  expect(violations, "WCAG 2.2 AA violations on " + surface).toEqual([]);
}

test.describe("WCAG 2.2 AA automated accessibility scan", () => {
  test("home and banking navigation", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page.locator("#main-content")).toBeVisible();
    await expect(page.locator("#moneta-finance-tabs [data-finance-tab]")).toHaveCount(5);
    await expect(page.locator("#mobile-bottom-navigation [data-bottom-view]")).toHaveCount(4);
    await expect(page.locator("#menu-toggle,#command-layer,#primary-navigation")).toHaveCount(0);
    await auditSurface(page, testInfo, "home");
    await navigateToModule(page, "income-work");
    await auditSurface(page, testInfo, "banking-navigation");
    await openGlobalView(page, "learn");
    await expect(page.locator("#view .tutorial-module-page")).toBeVisible();
    await auditSurface(page, testInfo, "learning-centre");
  });

  test("operational form modal", async ({ page }, testInfo) => {
    await page.goto("/");
    await navigateToModule(page, "overview");
    await focusWorkspaceCollection(page, "monthClosures");
    await page.locator('[data-workspace-add="workspace.monthClosures"]').click();
    await expect(page.locator("#workspace-modal")).toBeVisible();
    await auditSurface(page, testInfo, "workspace-modal");
  });
});
