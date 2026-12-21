import { test, expect } from "@playwright/test";
import { MODULES } from "../src/app/module-registry.js";
import { WORKSPACE_PANELS } from "../src/app/workspace-panels.js";

test("all composed operational areas render a labelled, openable and dismissible form", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "Full 200-area smoke audit runs once on desktop Chromium; cross-browser coverage is in the shared journey suite.");
  test.setTimeout(180_000);
  await page.goto("/");

  const results = [];
  for (const module of MODULES) {
    await page.locator("#menu-toggle").click();
    const moduleCard = page.locator('#command-content .command-module-card[data-module="' + module.id + '"]');
    await expect(moduleCard, "module " + module.id + " must be reachable").toHaveCount(1);
    await moduleCard.click();

    for (const panel of WORKSPACE_PANELS[module.id] ?? []) {
      const areaId = module.id + "::" + panel.collection;
      const opener = page.locator('[data-workspace-add="workspace.' + panel.collection + '"]');
      await expect(opener, "area " + areaId + " must be rendered once").toHaveCount(1);
      await opener.click();

      const form = page.locator("#workspace-form");
      await expect(form, "form for " + areaId).toBeVisible();
      await expect(page.locator("#workspace-close"), "opening " + areaId + " must not focus a text-entry field").toBeFocused();
      await expect(form.locator(".workspace-field")).toHaveCount(panel.fields.length);

      const fieldAudit = await form.locator(".workspace-field").evaluateAll(nodes => nodes.map(node => {
        const hasVisibleLabel = Boolean(
          node.querySelector(":scope > label") ||
          node.querySelector(":scope > legend") ||
          node.querySelector(":scope > span") ||
          node.querySelector("[aria-label]") ||
          node.querySelector("[aria-labelledby]")
        );
        const controls = [...node.querySelectorAll("input,select,textarea,button")];
        return {
          hasVisibleLabel,
          controlCount: controls.length,
          ids: controls.map(control => control.id).filter(Boolean)
        };
      }));
      expect(fieldAudit.every(item => item.hasVisibleLabel && item.controlCount > 0), "field labels and controls in " + areaId).toBeTruthy();

      const ids = fieldAudit.flatMap(item => item.ids);
      expect(new Set(ids).size, "control IDs in " + areaId).toBe(ids.length);

      results.push({
        areaId,
        moduleId: module.id,
        fieldCount: panel.fields.length,
        formRendered: true,
        labelled: true,
        uniqueControlIds: true,
        openClose: true
      });

      await page.locator("#workspace-close").click();
      await expect(form).toHaveCount(0);
    }
  }

  const expected = Object.values(WORKSPACE_PANELS).reduce((total, panels) => total + panels.length, 0);
  expect(results).toHaveLength(expected);
  await testInfo.attach("operational-area-form-smoke-audit.json", {
    body: JSON.stringify({
      project: testInfo.project.name,
      modules: MODULES.length,
      areas: results.length,
      fields: results.reduce((total, area) => total + area.fieldCount, 0),
      results
    }, null, 2),
    contentType: "application/json"
  });
});
