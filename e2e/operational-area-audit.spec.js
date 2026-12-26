import { test, expect } from "@playwright/test";
import { MODULES } from "../src/app/module-registry.js";
import { WORKSPACE_PANELS } from "../src/app/workspace-panels.js";
import { focusWorkspaceCollection } from "./workspace-navigation.js";

const VIEWPORTS = [
  { name: "mobile", width: 360, height: 780 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 1000 }
];
const TEXT_SIZES = ["normal", "large", "xlarge"];

test("all operational forms pass responsive geometry and interaction audits", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "The exhaustive 200-area matrix runs once on desktop Chromium.");
  test.setTimeout(600_000);

  const results = [];
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");
    await page.locator("html").evaluate(element => element.setAttribute("data-text-size", "normal"));

    for (const module of MODULES) {
      await page.locator("#menu-toggle").click();
      const moduleCard = page.locator('#command-content .command-module-card[data-module="' + module.id + '"]');
      await expect(moduleCard, "module " + module.id + " must be reachable at " + viewport.name).toHaveCount(1);
      await moduleCard.click();

      for (const panel of WORKSPACE_PANELS[module.id] ?? []) {
        const areaId = module.id + "::" + panel.collection;
        const areaCard = await focusWorkspaceCollection(page, panel.collection);
        const opener = areaCard.locator('[data-workspace-add="workspace.' + panel.collection + '"]');
        await expect(opener, "area " + areaId + " must be rendered").toHaveCount(1);
        await opener.click();

        const form = page.locator("#workspace-form");
        await expect(form, "form for " + areaId).toBeVisible();
        await expect(form).toHaveAttribute("data-density", panel.fields.length <= 4 ? "compact" : panel.fields.length <= 8 ? "standard" : "wide");
        await expect(form.locator(".sp-modal-header")).toBeVisible();
        await expect(form.locator(".sp-modal-body")).toBeVisible();
        await expect(form.locator(".sp-modal-footer button[type=submit]")).toBeEnabled();
        await expect(form.locator(".workspace-field")).toHaveCount(panel.fields.length);
        await expect(form.locator(".sp-modal-close")).toBeFocused();

        const fieldAudit = await form.locator(".workspace-field").evaluateAll(nodes => nodes.map(node => {
          const label = node.matches("label") ? node : node.querySelector(":scope > label");
          const controls = [...node.querySelectorAll("input,select,textarea,button")];
          return {
            hasVisibleLabel: Boolean(label?.textContent?.trim() || node.querySelector("legend")?.textContent?.trim()),
            controlCount: controls.length,
            ids: controls.map(control => control.id).filter(Boolean)
          };
        }));
        expect(fieldAudit.every(item => item.hasVisibleLabel && item.controlCount > 0), "labels and controls in " + areaId).toBeTruthy();
        const ids = fieldAudit.flatMap(item => item.ids);
        expect(new Set(ids).size, "unique field control IDs in " + areaId).toBe(ids.length);

        const noteLabels = await form.locator(".workspace-field").evaluateAll(fields =>
          fields.map(field => (field.matches("label") ? field : field.querySelector(":scope > label"))?.textContent || "")
            .filter(label => /observaç|anotaç|notes?/i.test(label))
        );
        expect(noteLabels, "no generic notes fields in " + areaId).toEqual([]);

        for (const textSize of TEXT_SIZES) {
          await page.locator("html").evaluate((element, size) => element.setAttribute("data-text-size", size), textSize);
          const geometry = await form.evaluate(dialog => {
            const rect = dialog.getBoundingClientRect();
            const viewportWidth = document.documentElement.clientWidth;
            const viewportHeight = document.documentElement.clientHeight;
            const visibleFields = [...dialog.querySelectorAll(".workspace-field")]
              .filter(field => field.getClientRects().length);
            const outsideFields = visibleFields.filter(field => {
              const box = field.getBoundingClientRect();
              return box.left < rect.left - 1 || box.right > rect.right + 1;
            }).length;
            const fieldMetrics = visibleFields.map(field => {
              const box = field.getBoundingClientRect();
              const label = field.matches("label")
                ? field
                : field.querySelector(":scope > label, :scope > legend");
              const controls = [...field.querySelectorAll("input, select, textarea, button")]
                .filter(control => control.getClientRects().length && getComputedStyle(control).display !== "none");
              return {
                left: box.left,
                right: box.right,
                width: box.width,
                height: box.height,
                labelFontSize: label ? Number.parseFloat(getComputedStyle(label).fontSize) : 0,
                controls: controls.map(control => {
                  const controlBox = control.getBoundingClientRect();
                  return {
                    tag: control.tagName,
                    type: control.type || "",
                    left: controlBox.left,
                    right: controlBox.right,
                    width: controlBox.width,
                    height: controlBox.height,
                    fontSize: Number.parseFloat(getComputedStyle(control).fontSize) || 0,
                    hasAccessibleName: Boolean(
                      control.getAttribute("aria-label") ||
                      control.getAttribute("aria-labelledby") ||
                      control.labels?.length ||
                      control.closest("label")
                    )
                  };
                })
              };
            });
            const backdrop = dialog.closest(".sp-modal-backdrop");
            const body = dialog.querySelector(".sp-modal-body");
            const footer = dialog.querySelector(".sp-modal-footer");
            const bodyRect = body.getBoundingClientRect();
            const footerRect = footer.getBoundingClientRect();
            return {
              bodyScrollWidth: body.scrollWidth,
              bodyClientWidth: body.clientWidth,
              bodyOverflowY: getComputedStyle(body).overflowY,
              bodyLeft: bodyRect.left,
              bodyRight: bodyRect.right,
              footerBottom: footerRect.bottom,
              footerRight: footerRect.right,
              fieldMetrics,
              left: rect.left,
              right: rect.right,
              width: rect.width,
              height: rect.height,
              viewportWidth,
              viewportHeight,
              dialogScrollWidth: dialog.scrollWidth,
              dialogClientWidth: dialog.clientWidth,
              backdropScrollWidth: backdrop.scrollWidth,
              backdropClientWidth: backdrop.clientWidth,
              documentScrollWidth: document.documentElement.scrollWidth,
              documentClientWidth: document.documentElement.clientWidth,
              outsideFields,
              backdropOverflowY: getComputedStyle(backdrop).overflowY,
              dialogMaxHeight: getComputedStyle(dialog).maxHeight,
              dialogOverflowY: getComputedStyle(dialog).overflowY
            };
          });
          expect(geometry.width, areaId + " modal width at " + viewport.name + "/" + textSize).toBeGreaterThan(0);
          expect(geometry.height, areaId + " modal natural height at " + viewport.name + "/" + textSize).toBeGreaterThan(160);
          expect(geometry.left, areaId + " left boundary at " + viewport.name + "/" + textSize).toBeGreaterThanOrEqual(-1);
          expect(geometry.right, areaId + " right boundary at " + viewport.name + "/" + textSize).toBeLessThanOrEqual(geometry.viewportWidth + 1);
          expect(geometry.dialogScrollWidth, areaId + " dialog horizontal overflow at " + viewport.name + "/" + textSize).toBeLessThanOrEqual(geometry.dialogClientWidth + 1);
          expect(geometry.backdropScrollWidth, areaId + " backdrop horizontal overflow at " + viewport.name + "/" + textSize).toBeLessThanOrEqual(geometry.backdropClientWidth + 1);
          expect(geometry.documentScrollWidth, areaId + " document horizontal overflow at " + viewport.name + "/" + textSize).toBeLessThanOrEqual(geometry.documentClientWidth + 1);
          expect(geometry.outsideFields, areaId + " fields outside dialog at " + viewport.name + "/" + textSize).toBe(0);
          expect(geometry.backdropOverflowY, areaId + " backdrop vertical scrolling at " + viewport.name + "/" + textSize).toBe("auto");
          expect(geometry.dialogMaxHeight, areaId + " content-driven height at " + viewport.name + "/" + textSize).toBe("none");
          expect(geometry.dialogOverflowY, areaId + " no nested dialog scroll at " + viewport.name + "/" + textSize).toBe("visible");
          expect(geometry.bodyScrollWidth, areaId + " modal body horizontal overflow at " + viewport.name + "/" + textSize).toBeLessThanOrEqual(geometry.bodyClientWidth + 1);
          expect(geometry.bodyOverflowY, areaId + " modal body must not clip content at " + viewport.name + "/" + textSize).toBe("visible");
          expect(geometry.bodyLeft, areaId + " modal body left boundary at " + viewport.name + "/" + textSize).toBeGreaterThanOrEqual(geometry.left - 1);
          expect(geometry.bodyRight, areaId + " modal body right boundary at " + viewport.name + "/" + textSize).toBeLessThanOrEqual(geometry.right + 1);
          expect(geometry.footerRight, areaId + " footer right boundary at " + viewport.name + "/" + textSize).toBeLessThanOrEqual(geometry.right + 1);
          expect(geometry.footerBottom, areaId + " footer remains inside dialog at " + viewport.name + "/" + textSize).toBeLessThanOrEqual(geometry.bottom + 1);
          expect(geometry.fieldMetrics, "individual field metrics in " + areaId).toHaveLength(panel.fields.length);
          for (const [fieldIndex, field] of geometry.fieldMetrics.entries()) {
            const fieldLabel = panel.fields[fieldIndex]?.label || panel.fields[fieldIndex]?.key || "field " + fieldIndex;
            expect(field.width, areaId + "/" + fieldLabel + " width at " + viewport.name + "/" + textSize).toBeGreaterThan(0);
            expect(field.height, areaId + "/" + fieldLabel + " height at " + viewport.name + "/" + textSize).toBeGreaterThan(0);
            expect(field.left, areaId + "/" + fieldLabel + " left boundary at " + viewport.name + "/" + textSize).toBeGreaterThanOrEqual(geometry.left - 1);
            expect(field.right, areaId + "/" + fieldLabel + " right boundary at " + viewport.name + "/" + textSize).toBeLessThanOrEqual(geometry.right + 1);
            expect(field.labelFontSize, areaId + "/" + fieldLabel + " label font at " + viewport.name + "/" + textSize).toBeGreaterThan(0);
            expect(field.controls.length, areaId + "/" + fieldLabel + " visible controls at " + viewport.name + "/" + textSize).toBeGreaterThan(0);
            for (const control of field.controls) {
              expect(control.width, areaId + "/" + fieldLabel + " control width at " + viewport.name + "/" + textSize).toBeGreaterThan(0);
              expect(control.height, areaId + "/" + fieldLabel + " control height at " + viewport.name + "/" + textSize).toBeGreaterThan(0);
              expect(control.left, areaId + "/" + fieldLabel + " control left at " + viewport.name + "/" + textSize).toBeGreaterThanOrEqual(field.left - 1);
              expect(control.right, areaId + "/" + fieldLabel + " control right at " + viewport.name + "/" + textSize).toBeLessThanOrEqual(field.right + 1);
              expect(control.fontSize, areaId + "/" + fieldLabel + " control font at " + viewport.name + "/" + textSize).toBeGreaterThan(0);
              expect(control.hasAccessibleName, areaId + "/" + fieldLabel + " accessible control name at " + viewport.name + "/" + textSize).toBeTruthy();
            }
          }
          results.push({ areaId, viewport: viewport.name, textSize, geometry });
        }

        const writable = form.locator('[data-writing-locked="true"]').first();
        if (await writable.count()) {
          await writable.scrollIntoViewIfNeeded();
          const before = await writable.boundingBox();
          await writable.click();
          await expect(writable).toHaveAttribute("data-writing-armed", "true");
          await expect(writable).toHaveJSProperty("readOnly", true);
          await writable.click();
          await expect(writable).toHaveJSProperty("readOnly", false);
          const after = await writable.boundingBox();
          expect(Math.abs(after.x - before.x), "writing field horizontal stability in " + areaId).toBeLessThan(1);
          expect(Math.abs(after.y - before.y), "writing field vertical stability in " + areaId).toBeLessThan(1);
          await writable.blur();
        }

        const selectTriggers = form.locator(".custom-select-trigger");
        for (let index = 0; index < await selectTriggers.count(); index++) {
          const trigger = selectTriggers.nth(index);
          const wrapper = trigger.locator("xpath=..");
          const menu = wrapper.locator(".custom-select-menu");
          await trigger.click();
          await expect(menu, "selector opens in " + areaId).toBeVisible();
          await expect(menu.locator('[role="option"]').first()).toBeVisible();
          await trigger.click();
          await expect(menu).toBeHidden();
        }

        const dateDisplays = form.locator(".custom-date-display");
        for (let index = 0; index < await dateDisplays.count(); index++) {
          const display = dateDisplays.nth(index);
          const popup = page.locator("body>.custom-calendar[data-viewport-popover='true']:not(.custom-month-calendar)");
          await expect(display).toHaveJSProperty("tagName", "BUTTON");
          await display.click();
          await expect(popup, "date calendar opens without a text input in " + areaId).toBeVisible();
          await display.press("Escape");
          await expect(popup).toBeHidden();
        }

        const monthDisplays = form.locator(".custom-month-display");
        for (let index = 0; index < await monthDisplays.count(); index++) {
          const display = monthDisplays.nth(index);
          const popup = page.locator("body>.custom-calendar.custom-month-calendar[data-viewport-popover='true']");
          await display.click();
          await expect(popup, "month picker opens in " + areaId).toBeVisible();
          await display.click();
          await expect(popup).toBeHidden();
        }

        await form.locator(".sp-modal-close").click();
        await expect(form).toHaveCount(0);
      }
    }
  }

  const expectedAreas = Object.values(WORKSPACE_PANELS).reduce((total, panels) => total + panels.length, 0);
  expect(results).toHaveLength(expectedAreas * VIEWPORTS.length * TEXT_SIZES.length);
  await testInfo.attach("responsive-modal-audit.json", {
    body: JSON.stringify({
      modules: MODULES.length,
      areas: expectedAreas,
      viewports: VIEWPORTS,
      textSizes: TEXT_SIZES,
      geometryChecks: results.length,
      results
    }, null, 2),
    contentType: "application/json"
  });
});
