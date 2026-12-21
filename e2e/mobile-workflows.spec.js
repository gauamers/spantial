async function chooseCustomSelect(scope, sourceSelector, value) {
  const field=scope.locator(sourceSelector).locator("xpath=..");
  await field.locator(".custom-select-trigger").click();
  await field.locator('.custom-select-option[data-value="'+value+'"]').click();
}

import { test, expect } from "@playwright/test";

async function fillCustomDate(scope, selector, isoDate) {
  const hidden=scope.locator(selector);
  const wrapper=hidden.locator("xpath=..");
  const display=wrapper.locator(".custom-date-display");
  const popup=wrapper.locator(".custom-calendar:not(.custom-month-calendar)");
  const [year,month,day]=isoDate.split("-");
  await display.click();
  await expect(popup).toBeVisible();

  const currentFirst=await popup.locator("[data-date]").first().getAttribute("data-date");
  let cursor=new Date(currentFirst.slice(0,7)+"-01T00:00:00Z");
  const target=new Date(year+"-"+month+"-01T00:00:00Z");
  let steps=(target.getUTCFullYear()-cursor.getUTCFullYear())*12+
    target.getUTCMonth()-cursor.getUTCMonth();
  while(steps!==0){
    const direction=steps>0?1:-1;
    await popup.locator('[data-calendar-step="'+direction+'"]').click();
    steps-=direction;
  }
  await popup.locator('[data-date="'+isoDate+'"]').click();
  await expect(hidden).toHaveValue(isoDate);
}

test("mobile navigation, meter reading and inventory batch workflows fit the viewport", async ({ page }) => {
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await expect(page.locator("#menu-toggle")).toBeVisible();

  const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth&&document.body.scrollWidth<=window.innerWidth);
  expect(await overflow()).toBeTruthy();

  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="commitments"]').click();
  await page.locator("[data-record-meter]").click();
  const meterDialog=page.locator("#meter-form");
  await expect(meterDialog).toBeVisible();
  const meterBounds=await meterDialog.boundingBox();
  expect(meterBounds.width).toBeLessThanOrEqual(390);
  await chooseCustomSelect(meterDialog, '[name="utility"]', "water");
  await meterDialog.locator('[name="meterId"]').fill("contador-casa");
  await meterDialog.locator('[name="readingValue"]').fill("125");
  await fillCustomDate(meterDialog, '[name="readingDate"]', "2026-12-16");
  await meterDialog.locator('[name="unit"]').fill("m³");
  await meterDialog.locator("button.primary-button").click();
  await expect(page.locator("#view")).toContainText("Leituras e reconciliação de consumo");

  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="shopping"]').click();
  await page.locator('[data-workspace-add="workspace.marketProducts"]').click();
  await page.locator('#workspace-form [name="name"]').fill("Arroz mobile");
  await chooseCustomSelect(page.locator("#workspace-form"), '[name="unit"]', "kg");
  await page.locator('#workspace-form button[type="submit"]').click();

  await page.locator("[data-receive-batch]").click();
  const batchDialog=page.locator("#batch-form");
  await expect(batchDialog).toBeVisible();
  const batchBounds=await batchDialog.boundingBox();
  expect(batchBounds.width).toBeLessThanOrEqual(390);
  await batchDialog.locator('[name="batchCode"]').fill("LOTE-MOBILE-01");
  await batchDialog.locator('[name="quantity"]').fill("3");
  await fillCustomDate(batchDialog, '[name="receivedDate"]', "2026-12-16");
  await fillCustomDate(batchDialog, '[name="expiryDate"]', "2027-12-31");
  await batchDialog.locator('[name="unitCost"]').fill("4.50");
  await chooseCustomSelect(batchDialog, '[name="accountId"]', "cash");
  await batchDialog.locator("button.primary-button").click();

  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem("financial-power.v1")));
  expect(stored.financialWorkspace.meterReadings).toHaveLength(1);
  expect(stored.financialWorkspace.inventoryBatches).toHaveLength(1);
  expect(stored.financialWorkspace.inventoryBatches[0].quantityRemaining).toBe(3);
  expect(await overflow()).toBeTruthy();
  expect(errors).toEqual([]);
});
