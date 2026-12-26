async function chooseCustomSelect(scope, sourceSelector, value) {
  const field=scope.locator(sourceSelector).locator("xpath=..");
  await field.locator(".custom-select-trigger").click();
  await field.locator('.custom-select-option[data-value="'+value+'"]').click();
}

async function fillField(locator, value) {
  if (await locator.getAttribute("data-writing-locked") === "true") {
    await locator.click();
    await expect(locator).toHaveAttribute("data-writing-armed", "true");
    await locator.click();
    await expect(locator).not.toHaveAttribute("data-writing-locked", "true");
  }
  await locator.fill(value);
}

import { test, expect } from "@playwright/test";
import { createEmptyState } from "../src/domain/core/financial-state.js";
import { WORKSPACE_PANELS } from "../src/app/workspace-ui.js";

async function focusWorkspaceCollection(page, collection) {
  const owner=Object.entries(WORKSPACE_PANELS).find(([,panels])=>panels.some(panel=>panel.collection===collection))?.[0];
  if(owner){
    const currentArea=page.locator('#view [data-operational-module="'+owner+'"]');
    if(!(await currentArea.count())){
      if(await page.locator("#menu-toggle").getAttribute("aria-expanded")!=="true") await page.locator("#menu-toggle").click();
      await page.locator('#command-content .command-module-card[data-module="'+owner+'"]').click();
    }
  }
  const card=page.locator('[data-workspace-collection="workspace.'+collection+'"]').first();
  const groupIndex=await card.evaluate(element=>element.closest("[data-workspace-section-panel]")?.dataset.workspaceSectionPanel ?? null);
  if(groupIndex!==null){
    const area=card.locator("xpath=ancestor::section[@data-operational-module]");
    const tab=area.locator('[data-workspace-section="'+groupIndex+'"]');
    if(await tab.count()&&await tab.getAttribute("aria-pressed")!=="true") await tab.click();
  }
  await expect(card).toBeVisible();
  return card;
}

async function fillCustomDate(page, scope, selector, isoDate) {
  const hidden=scope.locator(selector);
  const wrapper=hidden.locator("xpath=..");
  const display=wrapper.locator(".custom-date-display");
  const popup=page.locator("body>.custom-calendar[data-viewport-popover='true']:not(.custom-month-calendar)");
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

const EXPECTED_MODULES = [
  "overview",
  "intelligence",
  "cashflow",
  "occasional-income",
  "income-work",
  "financial-protection",
  "budget",
  "commitments",
  "routines",
  "calendar",
  "shopping",
  "vault",
  "goals-projects",
  "credit-assets",
  "administration"
];

test("initial overview renders before any navigation and the static controls respond", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/");
  await expect(page.locator("#view .bank-overview")).toBeVisible();
  await expect(page.locator("#view .bank-balance-card")).toBeVisible();
  await expect(page.locator("#view .bank-primary-action")).toHaveCount(4);
  await expect(page.locator("#page-title")).toHaveText("Resumo");
  const menu = page.locator("#command-center");
  await page.locator("#menu-toggle").click();
  await expect(menu).toBeVisible();
  await page.locator("#command-close").click();
  await expect(menu).toBeHidden();
  await expect(page.locator("#text-size-up,#text-size-down")).toHaveCount(0);
  await expect(page.locator("#settings-open")).toBeVisible();
  await page.locator("#settings-open").click();
  await expect(page.locator(".moneta-settings-page")).toBeVisible();
  await expect(page.locator('[data-settings-section="appearance"]')).toHaveAttribute("aria-current","page");
  expect(pageErrors).toEqual([]);
});

test("bank tabs switch whole service areas and workspace category buttons show one group at a time", async ({ page }) => {
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("/");
  await expect(page.locator(".moneta-sidebar,#primary-navigation")).toHaveCount(0);
  await expect(page.locator("#moneta-finance-tabs [data-finance-tab]")).toHaveCount(5);
  const tabs=page.locator("#moneta-finance-tabs [data-finance-tab]");
  await expect(tabs).toHaveCount(5);
  await page.locator('#moneta-finance-tabs [data-finance-section="activity"]').click();
  await expect(page.locator('#moneta-finance-tabs [data-finance-section="activity"]')).toHaveAttribute("aria-current","page");
  await expect(page.locator("#moneta-finance-subnav [data-module]")).toHaveCount(3);
  await page.locator('#moneta-finance-subnav [data-module="income-work"]').click();
  const area=page.locator('#view [data-operational-module="income-work"]');
  await expect(area).toBeVisible();
  const categoryButtons=area.locator("[data-workspace-section]");
  const categoryPanels=area.locator("[data-workspace-section-panel]");
  const count=await categoryButtons.count();
  expect(count).toBeGreaterThan(1);
  await expect(categoryButtons.first()).toHaveAttribute("aria-pressed","true");
  await expect(categoryPanels.first()).toBeVisible();
  await expect(categoryPanels.nth(1)).toBeHidden();
  await categoryButtons.nth(1).click();
  await expect(categoryButtons.nth(1)).toHaveAttribute("aria-pressed","true");
  await expect(categoryPanels.first()).toBeHidden();
  await expect(categoryPanels.nth(1)).toBeVisible();
  await page.locator('#moneta-finance-tabs [data-finance-section="business"]').click();
  await expect(page.locator('#view [data-operational-module="shopping"]')).toBeVisible();
  await expect(page.locator("#moneta-finance-subnav [data-module]")).toHaveCount(2);
  await page.setViewportSize({width:390,height:844});
  const bottom=page.locator("#mobile-bottom-navigation");
  await expect(bottom).toBeVisible();
  await expect(bottom.locator("[data-module]")).toHaveCount(5);
  await bottom.locator('[data-module="credit-assets"]').click();
  await expect(page.locator('#view [data-operational-module="credit-assets"]')).toBeVisible();
  await expect(page.locator('#moneta-finance-tabs [data-finance-section="cards"]')).toHaveAttribute("aria-current","page");
  expect(errors).toEqual([]);
});

test("opens the central command menu and selects one of the 15 modules", async ({ page }) => {
  const pageErrors=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto("/");
  const menu=page.locator("#command-center");
  const trigger=page.locator("#menu-toggle");
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded","false");
  await trigger.click();
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute("aria-hidden","false");
  const cards=menu.locator(".command-module-card[data-module]");
  await expect(cards).toHaveCount(15);
  const actualModules=await cards.evaluateAll(elements=>elements.map(element=>element.getAttribute("data-module")));
  expect(actualModules).toEqual([
    "overview","intelligence","cashflow","occasional-income","income-work",
    "budget","commitments","routines","calendar","financial-protection",
    "vault","goals-projects","credit-assets","shopping","administration"
  ]);
  await menu.locator('.command-module-card[data-module="intelligence"]').click();
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAttribute("aria-expanded","false");
  await expect(page.locator("#page-title")).toHaveText("Inteligência financeira");
  await expect(page.locator("#view .workspace-area")).toBeVisible();
  await expect(page.locator("#view .workspace-card").first()).toBeVisible();
  await expect(page.locator("#view [data-workspace-add]").first()).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("central menu closes through the close button, outside click and Escape", async ({ page }) => {
  await page.goto("/");
  const menu=page.locator("#command-center");
  const trigger=page.locator("#menu-toggle");
  const backdrop=page.locator("#nav-scrim");
  await trigger.click();
  await expect(menu).toBeVisible();
  const scrimState=await page.locator("#command-layer").evaluate(element=>{
    const scrim=getComputedStyle(element,"::before");
    const panel=getComputedStyle(element.querySelector("#command-center"));
    return {background:scrim.backgroundColor,filter:scrim.backdropFilter,zIndex:Number(panel.zIndex)};
  });
  expect(scrimState.background).toContain("0.88");
  expect(scrimState.filter).toContain("brightness(0.48)");
  expect(scrimState.zIndex).toBeGreaterThan(0);
  await page.locator("#command-close").click();
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(menu).toBeVisible();
  const viewport=page.viewportSize();
  await backdrop.click({position:{x:viewport.width-2,y:2},force:true});
  await expect(menu).toBeHidden();
  await trigger.click();
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
});

test("the command menu locks background interaction and preserves the page scroll position", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await page.evaluate(()=>window.scrollTo(0,Math.max(0,document.documentElement.scrollHeight-window.innerHeight)));
  const originalScroll=await page.evaluate(()=>window.scrollY);
  await page.locator("#menu-toggle").evaluate(element=>element.click());
  const locked=await page.evaluate(()=>({
    inert:document.querySelector(".app-shell").inert,
    ariaHidden:document.querySelector(".app-shell").getAttribute("aria-hidden"),
    bodyPosition:getComputedStyle(document.body).position,
    bodyTop:document.body.style.top
  }));
  expect(locked.inert).toBeTruthy();
  expect(locked.ariaHidden).toBe("true");
  expect(locked.bodyPosition).toBe("fixed");
  expect(locked.bodyTop).toBe("-"+originalScroll+"px");
  await page.mouse.move(385,800);
  await page.mouse.wheel(0,1000);
  await expect(page.locator("#command-center")).toBeVisible();
  expect(await page.evaluate(()=>document.body.style.top)).toBe(locked.bodyTop);
  await page.locator("#command-close").click();
  expect(await page.evaluate(()=>document.querySelector(".app-shell").inert)).toBeFalsy();
  expect(await page.evaluate(()=>window.scrollY)).toBe(originalScroll);
});

test("all 15 modules remain reachable in the viewport-bound command menu without horizontal scrolling", async ({ page }) => {
  for(const viewport of [{width:320,height:568},{width:390,height:844},{width:768,height:1024}]){
    await page.setViewportSize(viewport);
    await page.goto("/");
    await page.locator("#menu-toggle").click();
    const content=page.locator("#command-content");
    await expect(content.locator(".command-module-card[data-module]")).toHaveCount(15);
    await expect(content.locator(".command-recent-item")).toHaveCount(0);
    await expect(content.locator("[data-command-open-learning]")).toBeVisible();
    const dimensions=await content.evaluate(element=>({clientHeight:element.clientHeight,scrollHeight:element.scrollHeight,clientWidth:element.clientWidth,scrollWidth:element.scrollWidth,overflow:getComputedStyle(element).overflowY}));
    expect(["auto","scroll"]).toContain(dimensions.overflow);
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth+1);
    if(dimensions.scrollHeight>dimensions.clientHeight+2){
      await content.evaluate(element=>element.scrollTo({top:element.scrollHeight,behavior:"instant"}));
      expect(await content.evaluate(element=>element.scrollTop)).toBeGreaterThan(0);
    }
    await expect(page.locator("#command-center")).toBeVisible();
    await page.locator("#command-close").click();
  }
});

test("modules and recents share one menu while tutorials have a separate entry", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("spantial.module-recent.v1", JSON.stringify([
      {id:"overview",visitedAt:"2026-12-18T10:00:00.000Z"},
      {id:"intelligence",visitedAt:"2026-12-18T09:00:00.000Z"},
      {id:"cashflow",visitedAt:"2026-12-18T08:00:00.000Z"},
      {id:"budget",visitedAt:"2026-12-18T07:00:00.000Z"},
      {id:"commitments",visitedAt:"2026-12-18T06:00:00.000Z"}
    ]));
    localStorage.setItem("spantial.tutorial-recent.v1", JSON.stringify([
      {kind:"module",id:"income-work",title:"Renda e trabalho",moduleId:"income-work",visitedAt:"2026-12-18T11:00:00.000Z"}
    ]));
  });
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  const menu=page.locator("#command-center");
  await expect(menu.locator(".command-module-card[data-module]")).toHaveCount(15);
  await expect(menu.locator(".command-recent-item")).toHaveCount(6);
  await expect(menu.locator(".command-recent-item[data-module]")).toHaveCount(5);
  await expect(menu.locator('.command-recent-item[data-tutorial-kind="module"][data-tutorial-id="income-work"]')).toBeVisible();
  await expect(menu.locator("[data-command-view]")).toHaveCount(0);
  await menu.locator("#command-content [data-command-open-learning]").click();
  await expect(menu).toBeHidden();
  await expect(page.locator("#page-title")).toHaveText("Centro de aprendizagem");
});
 
test("tutorials open in a separate private learning module, not inside the menu", async ({ page }) => {
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("/");
  const menu=page.locator("#command-center");
  await page.locator("#menu-toggle").click();
  await expect(menu.locator(".command-module-card[data-module]")).toHaveCount(15);
  await page.locator('#command-content [data-command-open-learning]').click();
  await expect(menu).toBeHidden();
  await expect(page.locator("#page-title")).toHaveText("Centro de aprendizagem");
  await expect(page.locator("#view .tutorial-module-page")).toBeVisible();
  await expect(page.locator("#view .command-tutorial-grid")).toBeVisible();
  await expect(page.locator("#command-center .command-tutorial-card")).toHaveCount(0);

  await page.locator('#view .command-tutorial-card[data-tutorial-kind="module"][data-tutorial-id="income-work"]').click();
  const player=page.locator("#view .tutorial-player");
  await expect(player).toBeVisible();
  await expect(player).toContainText("Renda e trabalho");
  await expect(menu).toBeHidden();
  const coveredPanels=new Set();
  let explainedFields=0;
  for(let index=0;index<180;index++){
    const sectionLabel=(await player.locator(".tutorial-coach .eyebrow").textContent())?.trim();
    const heading=(await player.locator(".tutorial-coach h4").textContent())?.trim()||"";
    if(sectionLabel==="Entenda esta secção") coveredPanels.add(heading.replace("Conheça: ",""));
    if(sectionLabel==="O que preencher neste campo") explainedFields++;
    const next=player.locator('[data-command-action="tutorial-next"]');
    if(await next.count()===0) break;
    await next.evaluate(button=>button.click());
  }
  await expect(player).toContainText("Aplique o que aprendeu");
  expect(coveredPanels.size).toBeGreaterThan(10);
  expect(explainedFields).toBeGreaterThan(60);
  expect([...coveredPanels]).toContain("Propostas e contratos");
  expect([...coveredPanels]).toContain("Perfil de emprego");
  await player.locator('[data-command-action="tutorial-launch"]').click();
  await expect(page.locator("#page-title")).toHaveText("Renda e trabalho");
  const target=await focusWorkspaceCollection(page,"jobOffers");
  await expect(target).toBeVisible();
  await expect(target.locator("[data-workspace-add]")).toBeFocused();
  expect(errors).toEqual([]);
});

test("all 15 modules expose operational work areas instead of static inventory lists", async ({ page }) => {
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  const modules = await page.locator("#command-content .command-module-card[data-module]").evaluateAll(elements =>
    elements.map(element => element.dataset.module)
  );
  await page.locator("#command-close").click();
  for (const id of modules) {
    await page.locator("#menu-toggle").click();
    await page.locator('#command-content .command-module-card[data-module="' + id + '"]').click();
    const area = page.locator("#view [data-operational-module='" + id + "']");
    await expect(area).toBeVisible();
    expect(await area.locator(".workspace-card").count()).toBeGreaterThan(0);
    expect(await area.locator("[data-workspace-add]").count()).toBeGreaterThan(0);
    await expect(area.locator(".distribution-section, .distribution-source-headings")).toHaveCount(0);
  }
});

test("workspace records can be created, edited and deleted with an audit trail", async ({ page }) => {
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="intelligence"]').click();

  const scenarios=await focusWorkspaceCollection(page,"scenarios");
  await scenarios.locator('[data-workspace-add="workspace.scenarios"]').click();
  await fillField(page.locator('#workspace-form [name="name"]'), "Teste de queda de renda");
  await fillField(page.locator('#workspace-form [name="incomePercent"]'), "-25");
  await fillField(page.locator('#workspace-form [name="expensePercent"]'), "8");
  await fillField(page.locator('#workspace-form [name="horizonMonths"]'), "6");
  await page.locator('#workspace-form button[type="submit"]').click();
  await expect(scenarios.locator(".workspace-record")).toContainText("Teste de queda de renda");

  await scenarios.locator('[data-workspace-edit="workspace.scenarios"]').click();
  await fillField(page.locator('#workspace-form [name="name"]'), "Rendimento reduzido");
  await page.locator('#workspace-form button[type="submit"]').click();
  await expect(scenarios.locator(".workspace-record")).toContainText("Rendimento reduzido");

  await scenarios.locator('[data-workspace-delete="workspace.scenarios"]').click();
  await page.locator("#workspace-delete-confirm").click();
  await expect(scenarios.locator(".workspace-empty")).toBeVisible();
  const actions = await page.evaluate(() => JSON.parse(localStorage.getItem("financial-power.v1")).auditLog.map(entry => entry.action));
  expect(actions).toEqual(expect.arrayContaining(["workspace-record-created", "workspace-record-updated", "workspace-record-deleted"]));

  await page.locator("[data-calculate-forecast]").click();
  await expect(page.locator("#forecast-result table tbody tr")).toHaveCount(6);
});


test("project expenses and asset revaluations are available as domain operations", async ({ page }) => {
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="goals-projects"]').click({force:true});

  await page.locator("[data-add-project]").click();
  await fillField(page.locator('#record-form [name="name"]'), "Reforma da cozinha");
  await fillField(page.locator('#record-form [name="budget"]'), "500");
  await fillCustomDate(page, page.locator("#record-form"), '[name="startDate"]', "2026-12-01");
  await fillCustomDate(page, page.locator("#record-form"), '[name="targetDate"]', "2027-02-01");
  await page.locator("#record-form .primary-button").click();

  await page.locator("[data-project-expense]").click();
  await fillField(page.locator('#project-expense-form [name="amount"]'), "75");
  await fillCustomDate(page, page.locator("#project-expense-form"), '[name="date"]', "2026-12-16");
  await fillField(page.locator('#project-expense-form [name="description"]'), "Materiais iniciais");
  await page.locator("#project-expense-form .primary-button").click();
  await expect(page.locator("#view")).toContainText("Consumido: R$ 75,00");

  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="credit-assets"]').click();
  await page.locator("[data-add-asset]").click();
  await fillField(page.locator('#record-form [name="name"]'), "Computador");
  await chooseCustomSelect(page.locator("#record-form"), '[name="kind"]', "equipment");
  await fillCustomDate(page, page.locator("#record-form"), '[name="acquiredAt"]', "2026-11-01");
  await fillField(page.locator('#record-form [name="acquisitionValue"]'), "2500");
  await fillField(page.locator('#record-form [name="currentValue"]'), "2500");
  await chooseCustomSelect(page.locator("#record-form"), '[name="accountId"]', "cash");
  await page.locator("#record-form .primary-button").click();

  await page.locator("[data-revalue-asset]").click();
  await fillField(page.locator('#asset-revalue-form [name="value"]'), "2200");
  await fillCustomDate(page, page.locator("#asset-revalue-form"), '[name="date"]', "2026-12-16");
  await page.locator("#asset-revalue-form .primary-button").click();

  const audit = await page.evaluate(() => JSON.parse(localStorage.getItem("financial-power.v1")).auditLog.map(entry => entry.action));
  expect(audit).toContain("project-expense");
  expect(audit).toContain("asset-revalued");
});

test("recurrence batch generation creates pending occurrences only once", async ({ page }) => {
 await page.goto("/");
 await page.locator("#menu-toggle").click();
 await page.locator('#command-content .command-module-card[data-module="routines"]').click();
 await expect(page.locator("[data-generate-due-recurrences]")).toBeVisible();
 await fillCustomDate(page, page, "#recurrence-through-date", "2026-12-16");
 await page.locator("[data-generate-due-recurrences]").click();
 await expect(page.locator("#recurrence-generation-result")).toContainText("ocorrência(s) pendente(s)");
});

test("income source fields reuse the registered income-source catalogue", async ({ page }) => {
 await page.goto("/");
 await page.locator("#menu-toggle").click();
 await page.locator('#command-content .command-module-card[data-module="income-work"]').click();
 await page.locator('[data-add="income-work"]').click();
 const sourceForm=page.locator("#record-form");
 await fillField(sourceForm.locator('[name="name"]'),"Salário");
 await chooseCustomSelect(sourceForm,'[name="kind"]',"employment");
 await chooseCustomSelect(sourceForm,'[name="frequency"]',"monthly");
 await fillField(sourceForm.locator('[name="expectedAmount"]'),"1800");
 await chooseCustomSelect(sourceForm,'[name="expectedDay"]',"5");
 await sourceForm.locator('button[type="submit"]').click();

 await page.locator("#menu-toggle").click();
 await page.locator('#command-content .command-module-card[data-module="occasional-income"]').click();
 const incomePanel=await focusWorkspaceCollection(page,"oneOffIncome");
 await incomePanel.locator('[data-workspace-add="workspace.oneOffIncome"]').click();
 const form=page.locator("#workspace-form");
 await expect(form.locator('select[name="source"]')).toHaveCount(1);
 await chooseCustomSelect(form,'[name="source"]',"Salário");
 await form.locator('button[type="submit"]').click();
 await expect(incomePanel.locator(".workspace-record")).toContainText("Salário");
});

test("shopping stock purchase writes a ledger expense and price history", async ({ page }) => {
 await page.goto("/");
 await page.locator("#menu-toggle").click();
 await page.locator('#command-content .command-module-card[data-module="shopping"]').click();
 await focusWorkspaceCollection(page,"marketProducts");
  await page.locator('[data-workspace-add="workspace.marketProducts"]').click();
 await fillField(page.locator('#workspace-form [name="name"]'), "Arroz");
 await chooseCustomSelect(page.locator("#workspace-form"), '[name="unit"]', "kg");
 await page.locator('#workspace-form button[type="submit"]').click();

 const stockPanel=await focusWorkspaceCollection(page,"productStock");
 await stockPanel.locator('[data-workspace-add="workspace.productStock"]').click();
 const stockForm=page.locator("#workspace-form");
 await chooseCustomSelect(stockForm,'[name="productName"]',"Arroz");
 await chooseCustomSelect(stockForm,'[name="unit"]',"kg");
 await fillField(stockForm.locator('[name="quantity"]'),"3.5");
 await fillField(stockForm.locator('[name="minimumQuantity"]'),"0.5");
 await stockForm.locator('button[type="submit"]').click();
 await expect(stockPanel.locator(".workspace-record")).toContainText("Arroz");

 await page.locator("[data-stock-purchase]").click();
 await fillField(page.locator('#stock-form [name="quantity"]'), "2");
 await fillField(page.locator('#stock-form [name="price"]'), "5.50");
 await fillCustomDate(page, page.locator("#stock-form"), '[name="date"]', "2026-12-16");
 await page.locator("#stock-form .primary-button").click();
 const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("financial-power.v1")));
 expect(stored.transactions.some(tx => tx.stockProductId && tx.amountCents === 1100)).toBeTruthy();
 expect(stored.financialWorkspace.priceHistory).toHaveLength(1);
});

test("credit card installment plan reserves capacity and creates pending instalments", async ({ page }) => {
 await page.goto("/");
 await page.locator("#menu-toggle").click();
 await page.locator('#command-content .command-module-card[data-module="credit-assets"]').click();
 await page.locator('[data-add="credit-assets"]').click();
 await fillField(page.locator('#record-form [name="name"]'), "Cartão principal");
 await fillField(page.locator('#record-form [name="limit"]'), "10000");
 await chooseCustomSelect(page.locator("#record-form"), '[name="closingDay"]', "20");
 await chooseCustomSelect(page.locator("#record-form"), '[name="dueDay"]', "5");
 await page.locator('#record-form .primary-button').click();
 await page.locator("[data-installment-card]").click();
 await fillField(page.locator('#installment-form [name="description"]'), "Computador");
 await fillField(page.locator('#installment-form [name="total"]'), "300");
 await fillField(page.locator('#installment-form [name="count"]'), "3");
 await fillField(page.locator('#installment-form [name="interest"]'), "1");
 await fillCustomDate(page, page.locator("#installment-form"), '[name="date"]', "2026-12-20");
 await page.locator('#installment-form .primary-button').click();
 const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("financial-power.v1")));
 expect(stored.transactions.filter(tx => tx.installmentPlanId)).toHaveLength(3);
 expect(stored.transactions.filter(tx => tx.installmentPlanId).every(tx => tx.status === "pending")).toBeTruthy();
});

test("30-option checklist supports selection, persistence, editing and deletion", async ({ page }) => {
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="overview"]').click();
  const card=await focusWorkspaceCollection(page,"lifeAdminChecklist");
  await card.locator('[data-workspace-add="workspace.lifeAdminChecklist"]').click();
  const form=page.locator("#workspace-form");
  await fillField(form.locator('[name="title"]'), "Revisão de teste visual");
  await chooseCustomSelect(form, '[name="category"]', "housing");
  await expect(form.locator(".workspace-choice")).toHaveCount(30);
  await form.locator('[name="checklistTags"][value="essential"]').check();
  await form.locator('[name="checklistTags"][value="monthly"]').check();
  await form.locator('[name="checklistTags"][value="receipt"]').check();
  await form.locator('button[type="submit"]').click();
  await expect(card.locator(".workspace-record")).toContainText("Revisão de teste visual");
  await expect(card.locator(".workspace-record")).toContainText("Despesa essencial");
  await expect(card.locator(".workspace-record")).toContainText("Mensal");
  await card.locator('[data-workspace-edit="workspace.lifeAdminChecklist"]').click();
  await expect(form.locator('[name="checklistTags"][value="essential"]')).toBeChecked();
  await page.screenshot({path:"test-results/visual-overview-desktop.png",fullPage:true});
  await form.locator('button[type="submit"]').click();
  await card.locator('[data-workspace-delete="workspace.lifeAdminChecklist"]').click();
  await page.locator("#workspace-delete-confirm").click();
  await expect(card.locator(".workspace-empty")).toBeVisible();
  expect(errors).toEqual([]);
});

test("30-option checklist adapts its columns to the available modal width", async ({ page }) => {
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="overview"]').click();
  await focusWorkspaceCollection(page,"lifeAdminChecklist");
  await page.locator('[data-workspace-add="workspace.lifeAdminChecklist"]').click();
  const form=page.locator("#workspace-form");
  await expect(form).toBeVisible();
  await expect(form.locator(".workspace-option")).toHaveCount(30);
  const layout=await form.evaluate(element=>{
    const fieldset=element.querySelector(".workspace-multiselect");
    const grid=element.querySelector(".workspace-option-grid");
    const first=grid.querySelector(".workspace-option");
    const input=first.querySelector('input[type="checkbox"]');
    const caption=first.querySelector("span");
    const f=fieldset.getBoundingClientRect(),g=grid.getBoundingClientRect();
    const i=input.getBoundingClientRect(),t=caption.getBoundingClientRect();
    const columns=getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length;
    return {
      modal:element.getBoundingClientRect().toJSON(),
      fieldsetWidth:f.width,gridWidth:g.width,gridLeft:g.left,fieldsetLeft:f.left,
      columns,optionWidth:first.getBoundingClientRect().width,
      expectedColumnWidth:g.width/columns,
      checkboxRight:i.right,captionLeft:t.left,
      checkboxCenter:i.top+i.height/2,captionCenter:t.top+t.height/2,
      gridScroll:grid.scrollHeight,gridClient:grid.clientHeight,
      gridOverflowY:getComputedStyle(grid).overflowY,
      formScroll:element.scrollHeight,formClient:element.clientHeight,
      optionCount:grid.querySelectorAll(".workspace-option").length,
      lastOptionVisible:(()=>{
        grid.scrollTop=grid.scrollHeight;
        const last=grid.lastElementChild?.getBoundingClientRect(),bounds=grid.getBoundingClientRect();
        return Boolean(last&&last.top>=bounds.top-1&&last.bottom<=bounds.bottom+1);
      })()
    };
  });
  expect(layout.columns).toBe(3);
  expect(layout.gridWidth).toBeGreaterThanOrEqual(layout.fieldsetWidth-2);
  expect(layout.optionWidth).toBeGreaterThanOrEqual(layout.expectedColumnWidth-3);
  expect(layout.captionLeft).toBeGreaterThanOrEqual(layout.checkboxRight);
  expect(Math.abs(layout.captionCenter-layout.checkboxCenter)).toBeLessThanOrEqual(8);
  expect(layout.gridOverflowY).toBe("auto");
  expect(layout.gridClient).toBeLessThanOrEqual(280);
  expect(layout.gridScroll).toBeGreaterThan(layout.gridClient);
  expect(layout.optionCount).toBe(30);
  expect(layout.lastOptionVisible).toBeTruthy();
  expect(layout.formScroll).toBeLessThanOrEqual(layout.formClient+1);
  expect(layout.modal.width).toBeLessThan(390*.94);
  expect(layout.modal.height).toBeLessThan(844*.94);
  await page.screenshot({path:"test-results/visual-life-checklist-mobile.png"});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  expect(errors).toEqual([]);
});

test("ordinary record forms do not inherit unrelated 30-option checklists and stay compact", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="overview"]').click();
  const card=await focusWorkspaceCollection(page,"monthClosures");
  await card.locator('[data-workspace-add="workspace.monthClosures"]').click();
  const form=page.locator("#workspace-form");
  await expect(form).toBeVisible();
  await expect(form.locator(".workspace-multiselect")).toHaveCount(0);
  await expect(form.locator(".workspace-option")).toHaveCount(0);
  const bounds=await form.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.width).toBeLessThan(390*.94);
  expect(bounds.height).toBeLessThan(844*.62);
  const fieldCount=await form.locator(".workspace-form-grid>.workspace-field").count();
  expect(fieldCount).toBe(5);
});



test("invalid backup feedback uses a non-blocking accessible notice", async ({ page }) => {
  const dialogs=[];
  page.on("dialog",dialog=>{dialogs.push(dialog.type());return dialog.dismiss();});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="administration"]').click();
  await page.locator("#import-file").setInputFiles({
    name:"backup-invalido.json",
    mimeType:"application/json",
    buffer:Buffer.from("{ isto não é JSON }")
  });
  await expect(page.locator("#app-notice")).toBeVisible();
  await expect(page.locator("#app-notice")).toContainText("Importação recusada");
  expect(dialogs).toEqual([]);
});


test("bank overview organises real balances, quick actions and confirmed financial activity", async ({ page }) => {
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  const dashboard=page.locator("#view .bank-overview");
  await expect(dashboard).toBeVisible();
  await expect(dashboard.locator(".bank-balance-card")).toBeVisible();
  await expect(dashboard.locator(".bank-primary-action")).toHaveCount(4);
  await expect(dashboard.locator(".bank-money-card")).toHaveCount(4);
  await expect(dashboard.locator(".bank-section-card")).toHaveCount(4);
  await expect(page.locator("#moneta-finance-tabs [data-finance-tab]")).toHaveCount(5);
  const analytical=page.locator("#view [data-financial-dashboard]");
  await expect(analytical).toBeVisible();
  await expect(analytical.locator("svg.visual-chart")).toHaveCount(2);
  await expect(analytical.locator(".visual-gauge")).toHaveCount(2);
  await expect(analytical).toContainText("Fluxo de dinheiro");
  await expect(analytical).toContainText("Onde o dinheiro foi gasto");
  const balance=dashboard.locator(".bank-total-balance");
  const before=await balance.textContent();
  await dashboard.locator("[data-toggle-balance]").click();
  await expect(balance).toHaveText("••••••");
  await dashboard.locator("[data-toggle-balance]").click();
  await expect(balance).toHaveText(before);
  const dimensions=await page.evaluate(()=>({
    viewport:document.documentElement.clientWidth,
    page:document.documentElement.scrollWidth
  }));
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport);
  expect(errors).toEqual([]);
});


test("operational category editor uses the custom fixed catalogue and persists a selected category", async ({ page }) => {
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="intelligence"]').click();
  const card=await focusWorkspaceCollection(page,"analysisReviews");
  await card.locator('[data-workspace-add="workspace.analysisReviews"]').click();
  const form=page.locator("#workspace-form");
  await chooseCustomSelect(form,'[name="category"]',"groceries");
  await expect(form.locator('[name="category"]')).toHaveValue("groceries");
  await expect(form.locator('[name="category"]').locator("xpath=..").locator(".custom-select-trigger")).toContainText("Supermercado e mercearia");
  await fillField(form.locator('[name="title"]'), "Teste de categoria controlada");
  await form.locator('[name="date"]').evaluate(input=>{input.value="2026-12-16";input.dispatchEvent(new Event("change",{bubbles:true}));});
  await form.locator('button[type="submit"]').click();
  await expect(card.locator(".workspace-record")).toContainText("Teste de categoria controlada");
  await expect(card.locator(".workspace-record")).toContainText("Supermercado e mercearia");
  expect(errors).toEqual([]);
});

test("global financial profile persists and configures forecast and emergency reserve behaviour", async ({ page }) => {
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("/");
  await page.locator("#settings-open").click();
  await page.locator('[data-settings-section="financial"]').click();
  const form=page.locator("#global-profile-form");
  await chooseCustomSelect(form,'[name="employmentStatus"]',"unemployed");
  await chooseCustomSelect(form,'[name="financialMode"]',"emergency");
  await chooseCustomSelect(form,'[name="discipline"]',"emergency");
  await chooseCustomSelect(form,'[name="forecastMonths"]',"12");
  await chooseCustomSelect(form,'[name="emergencyMonths"]',"6");
  await fillField(form.locator('[name="referenceNetIncome"]'),"1800");
  await form.locator('button[type="submit"]').click();
  await expect(page.locator("#app-notice")).toContainText("Financial profile updated.");
  await page.reload();
  await page.locator("#settings-open").click();
  await page.locator('[data-settings-section="financial"]').click();
  await expect(page.locator('#global-profile-form [name="discipline"]')).toHaveValue("emergency");
  await expect(page.locator('#global-profile-form [name="referenceNetIncome"]')).toHaveValue("1800.00");
  await page.locator("[data-settings-back]").click();
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="intelligence"]').click();
  await expect(page.locator("#forecast-horizon")).toHaveValue("12");
  await expect(page.locator("#forecast-scenario")).toHaveValue("conservative");
  await expect(page.locator("#forecast-income")).toHaveValue("-10");
  await expect(page.locator("#forecast-expense")).toHaveValue("10");
  await chooseCustomSelect(page,"#forecast-scenario","optimistic");
  await expect(page.locator("#forecast-income")).toHaveValue("10");
  await expect(page.locator("#forecast-expense")).toHaveValue("-5");
  expect(errors).toEqual([]);
});

test("switching currency opens a separate financial profile while language stays independent", async ({ page }) => {
  const brlState=createEmptyState({currency:"BRL"});
  brlState.transactions.push({
    id:"brl-only-entry",type:"expense",status:"confirmed",amountCents:12500,
    date:"2026-12-20",accountId:"cash",paymentMethod:null,description:"BRL-only record"
  });
  await page.addInitScript(state=>{
    if(sessionStorage.getItem("spantial-profile-test-seeded")) return;
    localStorage.setItem("financial-power.active-profile.v1","BRL");
    localStorage.setItem("financial-power.profile.BRL.v1",JSON.stringify(state));
    localStorage.setItem("financial-power.v1",JSON.stringify(state));
    sessionStorage.setItem("spantial-profile-test-seeded","1");
  },brlState);
  await page.goto("/");
  await page.locator("#settings-open").click();
  await page.locator('[data-settings-section="language"]').click();
  const settings=page.locator("#environment-settings-form");
  await chooseCustomSelect(settings,'[name="language"]',"pt-BR");
  await Promise.all([
    page.waitForEvent("load"),
    settings.locator('button[type="submit"]').click()
  ]);
  await expect(page.locator("html")).toHaveAttribute("lang","pt-BR");
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem("financial-power.active-profile.v1"))).toBe("BRL");
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem("spantial.interface-language.v1"))).toBe("pt-BR");

  await page.locator("#settings-open").click();
  await page.locator('[data-settings-section="language"]').click();
  const cadSettings=page.locator("#environment-settings-form");
  await expect(cadSettings.locator('[name="currency"]')).toHaveValue("BRL");
  await chooseCustomSelect(cadSettings,'[name="currency"]',"CAD");
  await Promise.all([
    page.waitForEvent("load"),
    cadSettings.locator('button[type="submit"]').click()
  ]);
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem("financial-power.active-profile.v1"))).toBe("CAD");
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem("spantial.interface-language.v1"))).toBe("pt-BR");

  await page.locator("#settings-open").click();
  await page.locator('[data-settings-section="language"]').click();
  const activeCadSettings=page.locator("#environment-settings-form");
  await expect(activeCadSettings.locator('[name="currency"]')).toHaveValue("CAD");
  await chooseCustomSelect(activeCadSettings,'[name="currency"]',"BRL");
  await Promise.all([
    page.waitForEvent("load"),
    activeCadSettings.locator('button[type="submit"]').click()
  ]);
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem("financial-power.active-profile.v1"))).toBe("BRL");
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem("financial-power.profile.BRL.v1")));
  expect(stored.transactions.map(tx=>tx.id)).toContain("brl-only-entry");
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("financial-power.profile.CAD.v1")).transactions)).toHaveLength(0);
});

test("subscription payment creates a linked ledger entry and advances the renewal cycle", async ({ page }) => {
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="routines"]').click();
  const subscriptions=await focusWorkspaceCollection(page,"subscriptions");
  await subscriptions.locator('[data-workspace-add="workspace.subscriptions"]').click();
  const form=page.locator("#workspace-form");
  await fillField(form.locator('[name="name"]'),"Streaming plan");
  await fillField(form.locator('[name="provider"]'),"Example provider");
  await fillField(form.locator('[name="amountCents"]'),"25");
  await chooseCustomSelect(form,'[name="frequency"]',"monthly");
  await fillCustomDate(page,form,'[name="renewalDate"]',"2026-12-20");
  await chooseCustomSelect(form,'[name="status"]',"active");
  await form.locator('button[type="submit"]').click();
  const subscriptionRow=subscriptions.locator(".workspace-record").filter({hasText:"Streaming plan"});
  await expect(subscriptionRow).toBeVisible();
  const createdSubscription=await page.evaluate(()=>JSON.parse(localStorage.getItem("financial-power.profile.BRL.v1")).financialWorkspace.subscriptions.find(item=>item.name==="Streaming plan"));
  expect(createdSubscription).toBeTruthy();
  await subscriptionRow.locator('[data-quick="subscription-payment"]').click();
  const payment=page.locator("#quick-form");
  await chooseCustomSelect(payment,'[name="accountId"]',"cash");
  await fillField(payment.locator('[name="amount"]'),"25");
  await fillCustomDate(page,payment,'[name="date"]',"2026-12-23");
  await payment.locator('button[type="submit"]').click();
  await expect(payment).toBeHidden();
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem("financial-power.profile.BRL.v1")));
  const entry=stored.transactions.find(tx=>tx.subscriptionId===createdSubscription.id);
  expect(entry).toBeTruthy();
  expect(entry.status).toBe("confirmed");
  expect(entry.subscriptionCycleDate).toBe("2026-12-20");
  const saved=stored.financialWorkspace.subscriptions.find(item=>item.id===createdSubscription.id);
  expect(saved.renewalDate).toBe("2027-01-23");
  expect(saved.lastPaidDate).toBe("2026-12-23");
  expect(errors).toEqual([]);
});

test("ledger category choices follow transaction type and hide irrelevant transfer fields", async ({ page }) => {
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="cashflow"]').click();
  await page.locator('[data-add="cashflow"]').click();
  const form=page.locator("#record-form");
  const category=form.locator('[name="categoryId"]');
  await expect(form.locator('[name="paymentMethod"] option[value="pix"]')).toHaveCount(1);
  await expect(form.locator('[name="paymentMethod"]').locator("xpath=ancestor::label")).toBeVisible();
  await chooseCustomSelect(form,'[name="type"]',"income");
  await expect(category.locator('option[value="salary"]')).toHaveCount(1);
  await expect(category.locator('option[value="groceries"]')).toHaveCount(0);
  await chooseCustomSelect(form,'[name="categoryId"]',"salary");
  await expect(category).toHaveValue("salary");
  await chooseCustomSelect(form,'[name="type"]',"transfer");
  await expect(category.locator("xpath=ancestor::label")).toBeHidden();
  await expect(form.locator('[name="paymentMethod"]').locator("xpath=ancestor::label")).toBeHidden();
  await expect(form.locator('[name="paymentMethod"]')).toHaveValue("");
  await expect(form.locator('[name="destinationAccountId"]').locator("xpath=ancestor::label")).toBeVisible();
});


test("writable fields show contextual examples before the user types", async ({ page }) => {
  await page.goto("/");
  await focusWorkspaceCollection(page,"marketProducts");
  const products=page.locator('[data-workspace-add="workspace.marketProducts"]');
  await products.click();
  const form=page.locator("#workspace-form");
  const name=form.locator('input[name="name"]');
  await expect(name).toHaveAttribute("placeholder",/Ex\.:/);
  const textFields=form.locator('input[type="text"],input[type="number"],textarea');
  const count=await textFields.count();
  for(let index=0;index<count;index++){
    const field=textFields.nth(index);
    await expect(field).toHaveAttribute("placeholder",/Ex\.:|Pesquisar/);
  }
});
 
test("the redesigned workspace keeps typography controls inside settings", async ({ page }) => {
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  const assertFont=async(selector,minSize)=>{
    const target=page.locator(selector).first();
    await expect(target).toBeVisible();
    const size=await target.evaluate(element=>Number.parseFloat(getComputedStyle(element).fontSize));
    expect(size,selector+" should be at least "+minSize+"px").toBeGreaterThanOrEqual(minSize);
  };

  await assertFont(".moneta-page-heading h1",30);
  await assertFont(".bank-total-balance",34);
  await assertFont(".bank-section-heading h2",14);
  await expect(page.locator("#text-size-up,#text-size-down")).toHaveCount(0);

  await page.locator("#menu-toggle").click();
  await expect(page.locator(".moneta-navigation-drawer")).toBeVisible();
  await assertFont(".moneta-drawer-header h2",20);
  await assertFont(".moneta-mobile-space-heading span",8);
  await page.locator('#command-content [data-command-open-learning]').click();
  await assertFont("#page-title",20);

  await page.locator('[data-learning-action="dashboard"]').click();
  await page.locator("#settings-open").click();
  await expect(page.locator(".moneta-settings-page")).toBeVisible();
  await assertFont(".moneta-settings-intro h2",25);
  await assertFont(".moneta-preference-choice-copy strong",9);
  expect(errors).toEqual([]);
});

test("display preferences are configured in Settings and persist independently", async ({ page }) => {
  await page.goto("/");
  const root=page.locator("html");
  await expect(root).toHaveAttribute("data-text-size","normal");
  await expect(page.locator("#text-size-up,#text-size-down")).toHaveCount(0);
  await page.locator("#settings-open").click();
  await expect(page.locator(".moneta-settings-page")).toBeVisible();

  await page.locator('[data-display-setting="theme"][data-display-value="light"]').click();
  await expect(root).toHaveAttribute("data-theme","light");
  await page.locator('[data-display-setting="textSize"][data-display-value="large"]').click();
  await expect(root).toHaveAttribute("data-text-size","large");
  await page.locator('[data-display-setting="textSize"][data-display-value="xlarge"]').click();
  await expect(root).toHaveAttribute("data-text-size","xlarge");
  await page.locator('[data-display-setting="density"][data-display-value="compact"]').click();
  await expect(root).toHaveAttribute("data-density","compact");
  await page.locator('[data-display-setting="motion"][data-display-value="reduced"]').click();
  await expect(root).toHaveAttribute("data-motion","reduced");

  await page.reload();
  await expect(root).toHaveAttribute("data-theme","light");
  await expect(root).toHaveAttribute("data-text-size","xlarge");
  await expect(root).toHaveAttribute("data-density","compact");
  await expect(root).toHaveAttribute("data-motion","reduced");
  await page.locator("#settings-open").click();
  await page.locator('[data-display-setting="theme"][data-display-value="dark"]').click();
  await page.locator('[data-display-setting="textSize"][data-display-value="normal"]').click();
  await page.locator('[data-display-setting="density"][data-display-value="comfortable"]').click();
  await page.locator('[data-display-setting="motion"][data-display-value="system"]').click();
  await expect(root).toHaveAttribute("data-theme","dark");
  await expect(root).toHaveAttribute("data-text-size","normal");
});

test("the reading layout fits eight common viewport sizes without horizontal overflow", async ({ page }) => {
  const viewports=[
    {width:320,height:568},{width:360,height:800},{width:390,height:844},{width:430,height:932},
    {width:600,height:900},{width:768,height:1024},{width:1024,height:768},{width:1440,height:900}
  ];
  for(const viewport of viewports){
    await page.setViewportSize(viewport);
    await page.goto("/");
    const pageFits=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth);
    expect(pageFits,"dashboard overflows at "+viewport.width+"px").toBeTruthy();
    await page.locator("#menu-toggle").click();
    await expect(page.locator("#command-center")).toBeVisible();
    const menuBounds=await page.locator("#command-center").boundingBox();
    expect(menuBounds.width,"command menu exceeds "+viewport.width+"px").toBeLessThanOrEqual(viewport.width);
    const menuFits=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth);
    expect(menuFits,"command menu overflows at "+viewport.width+"px").toBeTruthy();
  }
});


test("custom select labels cannot open the hidden native control", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="overview"]').click();
  const card=await focusWorkspaceCollection(page,"upcomingExpenseRegister");
  await card.locator('[data-workspace-add="workspace.upcomingExpenseRegister"]').click();
  const form=page.locator("#workspace-form");
  const source=form.locator('select[name="status"]');
  const trigger=form.locator('.custom-select-field:has(select[name="status"])>.custom-select-trigger');
  await expect(source).toBeHidden();
  await expect(trigger).toBeVisible();
  const association=await source.evaluate(select=>{
    const label=document.querySelector('label[for="'+select.id+'"]');
    return {hidden:select.hidden,forValue:label?.htmlFor||"",labelledBy:select.parentElement.querySelector(".custom-select-trigger")?.getAttribute("aria-labelledby")||""};
  });
  expect(association.hidden).toBeTruthy();
  expect(association.forValue).toBe("");
  expect(association.labelledBy).not.toBe("");
  await trigger.click();
  await expect(form.locator('.custom-select-field:has(select[name="status"]) .custom-select-menu')).toBeVisible();
  await form.locator('.custom-select-field:has(select[name="status"]) [role="option"][data-value="planned"]').click();
  await expect(source).toHaveValue("planned");
  await expect(trigger).toContainText("Planeado");
});

test("workspace field labels and calendar controls share compact content-sized rows", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="intelligence"]').click();
  const card=await focusWorkspaceCollection(page,"analysisReviews");
  await card.locator('[data-workspace-add="workspace.analysisReviews"]').click();
  const form=page.locator("#workspace-form");
  await expect(form.locator(".workspace-field").filter({hasText:"Análise"}).locator("> label")).toHaveText("Análise");
  const dateField=form.locator(".workspace-field").filter({hasText:"Data"});
  const dateMetrics=await dateField.evaluate(element=>{
    const label=element.querySelector(":scope > label");
    const control=element.querySelector(":scope > .custom-date-field");
    const lr=label.getBoundingClientRect(),cr=control.getBoundingClientRect();
    return {gap:cr.top-lr.bottom,height:cr.height};
  });
  expect(dateMetrics.gap).toBeGreaterThanOrEqual(0);
  expect(dateMetrics.gap).toBeLessThanOrEqual(8);
  expect(dateMetrics.height).toBeLessThanOrEqual(42);
  const metrics=await form.evaluate(element=>{
    const grid=element.querySelector(".workspace-form-grid");
    const style=getComputedStyle(grid);
    return {
      display:style.display,
      scroll:grid.scrollHeight,
      client:grid.clientHeight,
      rowGap:Number.parseFloat(style.rowGap)||0,
      columnGap:Number.parseFloat(style.columnGap)||0
    };
  });
  expect(metrics.display).toBe("grid");
  expect(metrics.scroll).toBeLessThanOrEqual(metrics.client+1);
  expect(metrics.rowGap).toBeLessThanOrEqual(20);
  expect(metrics.columnGap).toBeLessThanOrEqual(20);
});

test("workspace forms use natural content height and responsive field rows", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="overview"]').click();
  const card=await focusWorkspaceCollection(page,"monthClosures");
  await card.locator('[data-workspace-add="workspace.monthClosures"]').click();
  const modal=page.locator("#workspace-modal");
  await expect(modal).toBeVisible();
  const metrics=await modal.evaluate(element=>{
    const dialog=element.querySelector(".dialog");
    const grid=element.querySelector(".workspace-form-grid");
    const button=element.querySelector('button[type="submit"]');
    const rect=dialog.getBoundingClientRect();
    const boxes=[...grid.children].map(field=>field.getBoundingClientRect());
    const ordered=[...boxes].sort((a,b)=>a.top-b.top);
    const maxGap=ordered.slice(1).reduce((max,item,index)=>Math.max(max,item.top-ordered[index].bottom),0);
    return {
      width:rect.width,height:rect.height,
      viewportWidth:document.documentElement.clientWidth,
      maxHeight:getComputedStyle(dialog).maxHeight,
      dialogOverflow:getComputedStyle(dialog).overflowY,
      backdropOverflow:getComputedStyle(element).overflowY,
      gridOverflow:getComputedStyle(grid).overflowY,
      gridScroll:grid.scrollHeight,gridClient:grid.clientHeight,
      buttonVisible:button.getBoundingClientRect().bottom<=rect.bottom+1,
      fieldsInside:boxes.every(box=>box.left>=rect.left-1&&box.right<=rect.right+1&&box.top>=rect.top-1&&box.bottom<=rect.bottom+1),
      maxGap
    };
  });
  expect(metrics.width).toBeLessThan(metrics.viewportWidth);
  expect(metrics.height).toBeGreaterThan(160);
  expect(metrics.maxHeight).toBe("none");
  expect(metrics.dialogOverflow).toBe("visible");
  expect(metrics.backdropOverflow).toBe("auto");
  expect(metrics.gridOverflow).toBe("visible");
  expect(metrics.gridScroll).toBeLessThanOrEqual(metrics.gridClient+1);
  expect(metrics.buttonVisible).toBeTruthy();
  expect(metrics.fieldsInside).toBeTruthy();
  expect(metrics.maxGap).toBeLessThanOrEqual(20);
});

test("long record dialogs lock the page and use the outer modal as the scroll surface", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="income-work"]').click();
  const offers=await focusWorkspaceCollection(page,"jobOffers");
  await expect(offers).toBeVisible();
  await page.evaluate(()=>window.scrollTo(0,Math.max(0,document.documentElement.scrollHeight-window.innerHeight)));
  const opener=offers.locator('[data-workspace-add="workspace.jobOffers"]');
  await opener.scrollIntoViewIfNeeded();
  const before=await page.evaluate(()=>window.scrollY);
  await opener.click();
  const modal=page.locator("#workspace-modal");
  await expect(modal).toBeVisible();
  const state=await page.evaluate(()=>{
    const backdrop=document.querySelector("#workspace-modal");
    const dialog=backdrop.querySelector(".dialog");
    const rect=dialog.getBoundingClientRect();
    return {
      bodyPosition:getComputedStyle(document.body).position,
      bodyOverflow:getComputedStyle(document.body).overflow,
      rootOverflow:getComputedStyle(document.documentElement).overflow,
      left:rect.left,right:rect.right,top:rect.top,
      viewportWidth:document.documentElement.clientWidth,
      backdropScrollHeight:backdrop.scrollHeight,
      backdropClientHeight:backdrop.clientHeight,
      backdropOverflowY:getComputedStyle(backdrop).overflowY,
      dialogMaxHeight:getComputedStyle(dialog).maxHeight,
      dialogOverflowY:getComputedStyle(dialog).overflowY
    };
  });
  expect(state.bodyPosition).toBe("fixed");
  expect(state.bodyOverflow).toContain("hidden");
  expect(state.rootOverflow).toBe("hidden");
  expect(state.left).toBeGreaterThanOrEqual(0);
  expect(state.right).toBeLessThanOrEqual(state.viewportWidth+1);
  expect(state.top).toBeGreaterThanOrEqual(0);
  expect(state.backdropScrollHeight).toBeGreaterThanOrEqual(state.backdropClientHeight);
  expect(state.backdropOverflowY).toBe("auto");
  expect(state.dialogMaxHeight).toBe("none");
  expect(state.dialogOverflowY).toBe("visible");
  await page.locator("#workspace-close").click();
  await expect(modal).toHaveCount(0);
  expect(await page.evaluate(()=>window.scrollY)).toBe(before);
});

test("checkbox labels stay beside their controls and preset work fields are selectable", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="income-work"]').click();

  const offers=await focusWorkspaceCollection(page,"jobOffers");
  await offers.locator('[data-workspace-add="workspace.jobOffers"]').click();
  const benefits=page.locator("#workspace-form .workspace-multiselect").filter({hasText:"Benefícios oferecidos"});
  await expect(benefits.locator(".workspace-choice")).toHaveCount(11);
  const choices=benefits.locator(".workspace-choice");
  for(let index=0;index<await choices.count();index++){
    const layout=await choices.nth(index).evaluate(element=>{
      const input=element.querySelector('input[type="checkbox"]');
      const caption=element.querySelector("span");
      const controlRect=input.getBoundingClientRect();
      const captionRect=caption.getBoundingClientRect();
      return {
        display:getComputedStyle(element).display,
        controlRight:controlRect.right,
        captionLeft:captionRect.left,
        controlCenterY:controlRect.top+controlRect.height/2,
        captionCenterY:captionRect.top+captionRect.height/2
      };
    });
    expect(["flex","grid"]).toContain(layout.display);
    expect(layout.captionLeft).toBeGreaterThanOrEqual(layout.controlRight-1);
    expect(Math.abs(layout.captionCenterY-layout.controlCenterY)).toBeLessThanOrEqual(3);
  }
  await page.locator("#workspace-close").click();

  const applications=await focusWorkspaceCollection(page,"jobApplications");
  await applications.locator('[data-workspace-add="workspace.jobApplications"]').click();
  await expect(page.locator('#workspace-form select[name="channel"] option')).toHaveCount(8);
  await page.locator("#workspace-form [data-dialog-close], #workspace-form .icon-button").first().click().catch(()=>{});

  const schedules=await focusWorkspaceCollection(page,"workSchedules");
  await schedules.locator('[data-workspace-add="workspace.workSchedules"]').click();
  await expect(page.locator('#workspace-form input[name="startTime"]')).toHaveAttribute("type","time");
  await expect(page.locator('#workspace-form input[name="endTime"]')).toHaveAttribute("type","time");
  await page.locator("#workspace-form [data-dialog-close], #workspace-form .icon-button").first().click().catch(()=>{});

  const payslips=await focusWorkspaceCollection(page,"payslipRecords");
  await payslips.locator('[data-workspace-add="workspace.payslipRecords"]').click();
  const checkbox=page.locator("#workspace-form .workspace-field-checkbox");
  await expect(checkbox).toContainText("Conferido com recibo");
  const geometry=await checkbox.evaluate(element=>{
    const input=element.querySelector("input");
    const label=element.querySelector("span");
    return {inputRight:input.getBoundingClientRect().right,labelLeft:label.getBoundingClientRect().left};
  });
  expect(geometry.labelLeft).toBeGreaterThanOrEqual(geometry.inputRight);
});

test("operational forms protect unsaved work and provide an accessible modal focus loop",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/");
 await page.locator("#menu-toggle").click();
 await page.locator('#command-content .command-module-card[data-module="commitments"]').click();
 await focusWorkspaceCollection(page,"upcomingExpenseRegister");
  const opener=page.locator('[data-workspace-add="workspace.upcomingExpenseRegister"]');
 await opener.click();
 const form=page.locator("#workspace-form");
 await expect(form).toBeVisible();
 await expect(form).toHaveAttribute("aria-modal","true");
 await fillField(form.locator('[name="title"]'), "Registo que ainda não quero perder");
 await form.locator("#workspace-close").click();
 await expect(form.locator("#workspace-discard-confirm")).toBeVisible();
 await form.locator("#workspace-keep-editing").click();
 await expect(form.locator("#workspace-discard-confirm")).toBeHidden();
 await form.locator("#workspace-close").click();
 await form.locator("#workspace-discard-changes").click();
 await expect(page.locator("#workspace-modal")).toHaveCount(0);
 await expect(opener).toBeFocused();
});


test("goal withdrawal is a confirmed internal transfer with no duplicate expense",async({page})=>{
 const errors=[];
 page.on("pageerror",error=>errors.push(error.message));
 const state=createEmptyState();
 state.accounts.push({id:"reserve",name:"Reserva da meta",type:"reserve",openingBalanceCents:0,currency:"BRL",archivedAt:null});
 state.goals.push({id:"goal-e2e",name:"Fundo de emergência",targetCents:100000,reserveAccountId:"reserve",active:true});
 state.transactions.push({
  id:"goal-e2e-contribution",goalId:"goal-e2e",type:"transfer",status:"confirmed",
  amountCents:25000,date:"2026-12-01",accountId:"cash",destinationAccountId:"reserve",
  description:"Aporte inicial"
 });
 await page.addInitScript(seed=>{
  localStorage.setItem("financial-power.v1",JSON.stringify(seed));
 },state);
 await page.goto("/");
 await page.locator("#menu-toggle").click();
 await page.locator('#command-content .command-module-card[data-module="goals-projects"]').click();
 const withdrawal=page.locator('[data-quick="goal-withdraw"][data-id="goal-e2e"]');
 await expect(withdrawal).toBeVisible();
 await withdrawal.click();
 const form=page.locator("#quick-form");
 await expect(form).toBeVisible();
 await expect(form.locator("h2")).toHaveText("Resgatar da meta");
 await chooseCustomSelect(form,'[name="accountId"]',"cash");
 await fillField(form.locator('[name="amount"]'), "100,00");
 await form.locator('button[type="submit"]').click();
 await expect(page.locator("#quick-modal")).toHaveCount(0);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("financial-power.v1")));
 expect(saved.transactions).toHaveLength(2);
 expect(saved.transactions[1].type).toBe("transfer");
 expect(saved.transactions[1].accountId).toBe("reserve");
 expect(saved.transactions[1].destinationAccountId).toBe("cash");
 expect(saved.transactions[1].goalId).toBe("goal-e2e");
 expect(saved.transactions.filter(transaction=>transaction.type==="expense")).toHaveLength(0);
 await expect(page.locator('[data-goal-progress="goal-e2e"]')).toContainText("R$ 150,00");
 expect(errors).toEqual([]);
});



test("adaptive workspace dialogs preserve natural height across narrow, zoomed, landscape and desktop viewports",async({page})=>{
  const sizes=[
    {width:320,height:568,scale:"xlarge"},
    {width:390,height:844,scale:"large"},
    {width:844,height:390,scale:"xlarge"},
    {width:768,height:1024,scale:"normal"},
    {width:1280,height:720,scale:"normal"}
  ];
  await page.setViewportSize(sizes[0]);
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="overview"]').click();
  const card=await focusWorkspaceCollection(page,"lifeAdminChecklist");
  await card.locator('[data-workspace-add="workspace.lifeAdminChecklist"]').click();
  const modal=page.locator("#workspace-modal");
  const form=page.locator("#workspace-form");
  await expect(modal).toBeVisible();
  const checklist=form.locator('select[name="checklistTags"]');
  await expect(checklist).toHaveCount(1);
  const selector=checklist.locator("xpath=following-sibling::*").locator(".custom-select-trigger");
  await selector.click();
  const menu=selector.locator("xpath=following-sibling::*[contains(@class,'custom-select-menu')]");
  await expect(menu.locator('[role="option"]')).toHaveCount(31);
  const selectedOption=menu.locator('[role="option"][data-value]:not([data-value=""])').first();
  const selectedValue=await selectedOption.getAttribute("data-value");
  await selectedOption.click();
  await expect(checklist).toHaveValue(selectedValue);

  for(const size of sizes){
    await page.setViewportSize({width:size.width,height:size.height});
    await page.locator("html").evaluate((element,scale)=>{element.dataset.textSize=scale;},size.scale);
    const geometry=await modal.evaluate(element=>{
      const dialog=element.querySelector(".dialog");
      const grid=element.querySelector(".workspace-form-grid");
      const submit=element.querySelector('button[type="submit"]');
      const r=dialog.getBoundingClientRect(),g=grid.getBoundingClientRect(),b=submit.getBoundingClientRect();
      const controls=[...grid.querySelectorAll('.workspace-field>input:not([type="checkbox"]):not([type="hidden"]),.workspace-field>textarea,.custom-select-trigger,.custom-date-display,.custom-month-display')];
      const outside=controls.filter(control=>{
        const box=control.getBoundingClientRect();
        return box.left<r.left-1||box.right>r.right+1;
      }).length;
      return {
        viewport:{width:document.documentElement.clientWidth,height:window.innerHeight},
        dialog:{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height},
        dialogMaxHeight:getComputedStyle(dialog).maxHeight,
        dialogOverflow:getComputedStyle(dialog).overflowY,
        backdropOverflow:getComputedStyle(element).overflowY,
        grid:{height:g.height,overflow:getComputedStyle(grid).overflowY,scroll:grid.scrollHeight,client:grid.clientHeight},
        submit:{top:b.top,bottom:b.bottom},
        controls:controls.length,
        outside
      };
    });
    expect(geometry.dialog.left).toBeGreaterThanOrEqual(-1);
    expect(geometry.dialog.top).toBeGreaterThanOrEqual(-1);
    expect(geometry.dialog.right).toBeLessThanOrEqual(geometry.viewport.width+1);
    expect(geometry.dialog.width).toBeGreaterThan(0);
    expect(geometry.dialog.height).toBeGreaterThan(0);
    expect(geometry.dialogMaxHeight).toBe("none");
    expect(geometry.dialogOverflow).toBe("visible");
    expect(geometry.backdropOverflow).toBe("auto");
    expect(geometry.grid.overflow).toBe("visible");
    expect(geometry.grid.height).toBeGreaterThan(0);
    expect(geometry.grid.scroll).toBeLessThanOrEqual(geometry.grid.client+1);
    expect(geometry.submit.top).toBeGreaterThanOrEqual(geometry.dialog.top);
    expect(geometry.submit.bottom).toBeLessThanOrEqual(geometry.dialog.bottom+1);
    expect(geometry.controls).toBeGreaterThan(0);
    expect(geometry.outside).toBe(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBeTruthy();
  }

  const trigger=form.locator('.custom-select-field .custom-select-trigger').first();
  const wrapper=trigger.locator("xpath=..");
  const localMenu=wrapper.locator(".custom-select-menu");
  await trigger.click();
  await expect(localMenu).toBeVisible();
  const menuBounds=await localMenu.evaluate(element=>{
    const r=element.getBoundingClientRect();
    return {left:r.left,right:r.right,width:innerWidth,dialogOverflow:getComputedStyle(document.querySelector("#workspace-form")).overflowY};
  });
  expect(menuBounds.left).toBeGreaterThanOrEqual(0);
  expect(menuBounds.right).toBeLessThanOrEqual(menuBounds.width+1);
  expect(menuBounds.dialogOverflow).toBe("visible");
  await trigger.click();
  await expect(localMenu).toBeHidden();
  await page.locator("#workspace-close").click();
  await page.locator("#workspace-discard-changes").click();
});

test("date and month pickers are button controls and remain unclipped",async({page})=>{
  await page.setViewportSize({width:360,height:640});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="intelligence"]').click();
  const card=await focusWorkspaceCollection(page,"analysisReviews");
  await card.locator('[data-workspace-add="workspace.analysisReviews"]').click();
  const form=page.locator("#workspace-form");
  const dateDisplay=form.locator(".custom-date-display").first();
  const calendar=page.locator("body>.custom-calendar[data-viewport-popover='true']:not(.custom-month-calendar)");
  await expect(dateDisplay).toHaveJSProperty("tagName","BUTTON");
  await dateDisplay.click();
  await expect(calendar).toBeVisible();
  await calendar.locator("[data-calendar-clear]").focus();
  await page.keyboard.press("Tab");
  await expect(form.locator(".sp-modal-close")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(calendar.locator("[data-calendar-clear]")).toBeFocused();
  const dateState=await page.evaluate(()=>{
    const active=document.activeElement;
    const dialog=document.querySelector("#workspace-form");
    return {activeTag:active?.tagName,dialogOverflow:getComputedStyle(dialog).overflowY};
  });
  expect(dateState.activeTag).toBe("BUTTON");
  expect(dateState.dialogOverflow).toBe("visible");
  const calendarBounds=await calendar.evaluate(element=>{
    const r=element.getBoundingClientRect();
    return {left:r.left,right:r.right,width:innerWidth};
  });
  expect(calendarBounds.left).toBeGreaterThanOrEqual(0);
  expect(calendarBounds.right).toBeLessThanOrEqual(calendarBounds.width+1);
  await dateDisplay.press("Escape");
  await expect(calendar).toBeHidden();

  const monthDisplay=form.locator(".custom-month-display").first();
  const monthCalendar=page.locator("body>.custom-calendar.custom-month-calendar[data-viewport-popover='true']");
  await monthDisplay.click();
  await expect(monthCalendar).toBeVisible();
  const monthBounds=await monthCalendar.evaluate(element=>{
    const r=element.getBoundingClientRect();
    return {left:r.left,right:r.right,width:innerWidth,dialogOverflow:getComputedStyle(document.querySelector("#workspace-form")).overflowY};
  });
  expect(monthBounds.left).toBeGreaterThanOrEqual(0);
  expect(monthBounds.right).toBeLessThanOrEqual(monthBounds.width+1);
  expect(monthBounds.dialogOverflow).toBe("visible");
  await monthDisplay.click();
  await expect(monthCalendar).toBeHidden();
  await page.locator("#workspace-close").click();
});

test("checkbox-only fields render as one aligned row without an orphan square",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="income-work"]').click();
  const card=await focusWorkspaceCollection(page,"payslipRecords");
  await card.locator('[data-workspace-add="workspace.payslipRecords"]').click();
  const checkbox=page.locator("#workspace-form .workspace-field-checkbox");
  const geometry=await checkbox.evaluate(element=>{
    const input=element.querySelector('input[type="checkbox"]'),caption=element.querySelector("span");
    const field=element.getBoundingClientRect(),control=input.getBoundingClientRect(),text=caption.getBoundingClientRect();
    return {field,control,text};
  });
  expect(geometry.control.left).toBeGreaterThanOrEqual(geometry.field.left);
  expect(geometry.text.left).toBeGreaterThanOrEqual(geometry.control.right-1);
  expect(Math.abs((geometry.control.top+geometry.control.bottom)/2-(geometry.text.top+geometry.text.bottom)/2)).toBeLessThanOrEqual(3);
  expect(geometry.control.right).toBeLessThan(geometry.field.right);
});

test("writing fields require a deliberate second tap and reset after leaving",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="commitments"]').click();
  const card=await focusWorkspaceCollection(page,"upcomingExpenseRegister");
  await card.locator('[data-workspace-add="workspace.upcomingExpenseRegister"]').click();
  const form=page.locator("#workspace-form");
  const field=form.locator('input[name="title"]');
  await expect(field).toBeVisible();
  await field.click();
  await expect(field).not.toBeFocused();
  await expect(field).toHaveAttribute("data-writing-armed","true");
  await field.click();
  await expect(field).toBeFocused();
  await fillField(field, "Despesa de teste");
  await expect(field).toHaveValue("Despesa de teste");
  const secondField=form.locator('input[name="amountCents"]');
  await secondField.click();
  await expect(field).not.toBeFocused();
  await expect(field).not.toHaveAttribute("data-writing-armed","true");
  await expect(secondField).not.toBeFocused();
  await secondField.click();
  await expect(secondField).toBeFocused();
  await field.click();
  await expect(secondField).not.toBeFocused();
  await expect(field).not.toBeFocused();
  await field.click();
  await expect(field).toBeFocused();
});

test("date fields open only the calendar and contain no orphan calendar button",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await page.locator("#menu-toggle").click();
  await page.locator('#command-content .command-module-card[data-module="intelligence"]').click();
  const card=await focusWorkspaceCollection(page,"analysisReviews");
  await card.locator('[data-workspace-add="workspace.analysisReviews"]').click();
  const form=page.locator("#workspace-form");
  const date=form.locator(".custom-date-display").first();
  await expect(date).toHaveJSProperty("tagName","BUTTON");
  await expect(date).not.toHaveAttribute("inputmode");
  await expect(form.locator(".custom-date-trigger")).toHaveCount(0);
  await date.click();
  const calendar=page.locator("body>.custom-calendar[data-viewport-popover='true']");
  await expect(calendar).toBeVisible();
  await expect(date).toBeFocused();
  await date.press("Escape");
  await expect(calendar).toBeHidden();
});


test("learning centre hides the financial month selector and restores it on exit",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/");
 const monthPicker=page.locator(".page-heading .month-picker");
 await expect(monthPicker).toBeVisible();
 const originalMonth=await page.locator("#month-filter").inputValue();
 await page.locator("#menu-toggle").click();
 await page.locator("#command-content [data-command-open-learning]").click();
 await expect(page.locator("#page-title")).toHaveText("Centro de aprendizagem");
 await expect(monthPicker).toBeHidden();
 await expect(page.locator("#month-filter")).toHaveValue(originalMonth);
 await page.locator('[data-learning-action="dashboard"]').click();
 await expect(monthPicker).toBeVisible();
 await expect(page.locator("#month-filter")).toHaveValue(originalMonth);
});

test("the mobile workspace drawer keeps all spaces reachable without horizontal overflow",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/");
 await page.locator("#menu-toggle").click();
 const menu=page.locator("#command-center");
 const content=page.locator("#command-content");
 await expect(menu).toBeVisible();
 await expect(content.locator(".command-module-card[data-module]")).toHaveCount(15);
 const geometry=await menu.evaluate(element=>{
  const panel=element.getBoundingClientRect();
  const content=element.querySelector("#command-content");
  const cards=[...content.querySelectorAll(".command-module-card")];
  const first=cards[0].getBoundingClientRect();
  const second=cards[1].getBoundingClientRect();
  return {
   panelWidth:panel.width,
   viewportWidth:innerWidth,
   panelHeight:panel.height,
   viewportHeight:innerHeight,
   contentWidth:content.clientWidth,
   contentScrollWidth:content.scrollWidth,
   firstCardHeight:first.height,
   secondCardTop:second.top,
   firstCardBottom:first.bottom
  };
 });
 expect(geometry.panelWidth).toBeLessThanOrEqual(geometry.viewportWidth);
 expect(geometry.panelHeight).toBeGreaterThanOrEqual(geometry.viewportHeight-2);
 expect(geometry.contentScrollWidth).toBeLessThanOrEqual(geometry.contentWidth+1);
 expect(geometry.firstCardHeight).toBeGreaterThanOrEqual(40);
 expect(geometry.secondCardTop).toBeGreaterThan(geometry.firstCardBottom-2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBeTruthy();
});
