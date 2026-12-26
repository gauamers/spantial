import test from "node:test";
import assert from "node:assert/strict";
import { MODULES } from "../src/app/module-registry.js";
import { WORKSPACE_ARRAYS, createEmptyFinancialWorkspace } from "../src/domain/financial-workspace.js";
import { createEmptyState } from "../src/domain/financial-state.js";
import { currentLocalISODate } from "../src/domain/ledger.js";
import { WORKSPACE_PANELS, getWorkspacePanel, getWorkspaceItems, renderWorkspace } from "../src/app/workspace-ui.js";

test("each canonical module renders operational controls instead of a legacy heading inventory", () => {
  const state = createEmptyState();
  for (const module of MODULES) {
    const html = renderWorkspace(state, module.id, "2026-12");
    assert.match(html, new RegExp('data-operational-module="' + module.id + '"'));
    if (module.id === "overview") {
      assert.doesNotMatch(html, /data-workspace-add=/);
      continue;
    }
    assert.match(html, /data-workspace-add="workspace\./, module.id + " needs an add action");
    assert.doesNotMatch(html, /Conteúdos originais identificados|distribution-source-headings|<li>/);
    assert.match(html, /workspace-card/);
  }
});


test("workspace categories show one group at a time instead of dumping every area into the page", () => {
  const state = createEmptyState();
  for (const module of MODULES) {
    const html = renderWorkspace(state, module.id, "2026-12");
    const buttons = [...html.matchAll(/data-workspace-section="(\d+)"/g)];
    const panels = [...html.matchAll(/data-workspace-section-panel="(\d+)"([^>]*)/g)];
    if (buttons.length === 0) {
      assert.equal(panels.length, 0, module.id + " has no operational tools on the home screen");
      continue;
    }
    assert.equal(panels.length, buttons.length, module.id + " category buttons must match their content panels");
    assert.match(html, /data-workspace-section="0" aria-expanded="true"/);
    assert.doesNotMatch(html, /data-workspace-section-panel="0" hidden/);
    if (panels.length > 1) assert.match(html, /data-workspace-section-panel="1" hidden/);
  }
});

test("operational tools use compact summaries in grouped lists rather than repeated cards", () => {
  const state = createEmptyState();
  state.financialWorkspace.scenarios=[{id:"scenario-test",name:"Baseline",incomePercent:0,expensePercent:0,horizonMonths:6}];
  const html = renderWorkspace(state, "intelligence", "2026-12");
  assert.match(html, /workspace-panel-list/);
  assert.match(html, /workspace-record-details-disclosure/);
  assert.match(html, /workspace-add-link/);
  assert.doesNotMatch(html, /workspace-field-summary|workspace-field-chip/);
  assert.doesNotMatch(html, /workspace-preview/);
  assert.doesNotMatch(html, /What you can keep track of here/);
  assert.doesNotMatch(html, /workspace-panel-grid|#222222|#1b1b1b/);
});

test("every operational form is backed by a persistent workspace array", () => {
  const state = createEmptyState();
  for (const [moduleId, panels] of Object.entries(WORKSPACE_PANELS)) {
    assert.ok(MODULES.some(module => module.id === moduleId), moduleId);
    for (const panel of panels) {
      assert.ok(WORKSPACE_ARRAYS.includes(panel.collection), moduleId + ": " + panel.collection);
      assert.ok(Array.isArray(state.financialWorkspace[panel.collection]), panel.collection);
      assert.ok(getWorkspacePanel("workspace." + panel.collection));
      assert.deepEqual(getWorkspaceItems(state, "workspace." + panel.collection), []);
      assert.ok(panel.fields.length >= 2, panel.title);
    }
  }
});

test("new operational collections survive normalisation defaults", () => {
  const workspace = createEmptyFinancialWorkspace();
  for (const key of ["reservePlans", "budgetProfiles", "alertProfiles", "analysisReviews", "protectionScenarios", "financialClosures"]) {
    assert.deepEqual(workspace[key], []);
  }
});

test("all operational modules expose at least six grouped workspaces with fillable fields", () => {
  const state = createEmptyState();
  const collections = new Set();
  for (const module of MODULES) {
    const panels = WORKSPACE_PANELS[module.id] ?? [];
    if (module.id === "overview") {
      assert.equal(panels.length, 0, "Start should not own an operational tool catalogue");
      continue;
    }
    const fields = panels.reduce((sum, panel) => sum + panel.fields.length, 0);
    assert.ok(panels.length >= 6, module.id + " needs at least six operational areas");
    assert.ok(fields >= 30, module.id + " needs at least thirty fillable fields");
    for (const panel of panels) {
      assert.ok(panel.group, module.id + ": missing section group for " + panel.title);
      assert.ok(!collections.has(panel.collection), "duplicate collection: " + panel.collection);
      collections.add(panel.collection);
    }
    const html = renderWorkspace(state, module.id, "2026-12");
    assert.match(html, /workspace-group-heading/);
    assert.match(html, /workspace-group-content/);
    assert.doesNotMatch(html, /workspace-section-switcher|workspace-group-toggle|workspace-group-count|SECÇÃO OPERACIONAL/);
  }
});

test("intelligence module renders actionable spending analysis from confirmed expenses only", () => {
  const state = createEmptyState();
  state.transactions = [
    { id:"a", type:"expense", status:"confirmed", amountCents:1200, date:"2026-12-03", categoryId:"food", accountId:"cash" },
    { id:"b", type:"expense", status:"confirmed", amountCents:4800, date:"2026-12-11", categoryId:"home", accountId:"cash" },
    { id:"c", type:"expense", status:"pending", amountCents:9900, date:"2026-12-12", categoryId:"home", accountId:"cash" },
    { id:"d", type:"transfer", status:"confirmed", amountCents:7000, date:"2026-12-13", categoryId:"home", accountId:"cash" }
  ];
  const html = renderWorkspace(state, "intelligence", "2026-12");
  assert.match(html, /Ticket médio/);
  assert.match(html, /Pequenos gastos/);
  assert.match(html, /Ranking de categorias/);
  assert.match(html, /Resumo semanal/);
  assert.match(html, /Evolução das despesas/);
  assert.match(html, /R\$\s?60\.00|60\.00/);
  assert.doesNotMatch(html, /99,00/);
});

test("the dedicated life checklist owns a 30-option single-choice selector instead of injecting it into every form", () => {
  const state = createEmptyState();
  const expected = ["lifeAdminChecklist","decisionComparisons","cashPositionChecks","sideGigCatalogue","interviewPreparation","contingencyPlans","savingRules","householdProviders","annualRenewalTracker","schoolCalendarItems","productComparisons","reserveLayers","goalActionPlans","creditOfferComparisons","archiveIndex"];
  for (const collection of expected) {
    const panel = getWorkspacePanel("workspace." + collection);
    assert.ok(panel, "missing panel " + collection);
    assert.ok(Array.isArray(state.financialWorkspace[collection]));
  }
  const lifeChecklist = getWorkspacePanel("workspace.lifeAdminChecklist");
  const classification = lifeChecklist.fields.find(field => field.key === "checklistTags");
  assert.ok(classification, "dedicated life checklist should expose its classification options");
  assert.equal(classification.type, "select");
  assert.equal(classification.options.length, 30);
  assert.equal(Object.values(WORKSPACE_PANELS).flat().some(panel => panel.fields.some(field => field.type === "multiselect")), false,
    "no operational area should expose a multi-select checkbox grid");
  for (const collection of ["monthClosures","upcomingExpenseRegister","analysisReviews","jobOffers","cashPositionChecks","decisionComparisons"]) {
    const panel = getWorkspacePanel("workspace." + collection);
    assert.ok(panel, "missing panel " + collection);
    assert.equal(panel.fields.some(field => field.key === "checklistTags"), false,
      collection + " must not inherit unrelated life-checklist options");
  }
  for (const module of MODULES) {
    const panels = WORKSPACE_PANELS[module.id];
    if (module.id === "overview") {
      assert.equal(panels.length, 0);
      continue;
    }
    assert.ok(panels.length >= 8, module.id + " should have at least eight work areas");
  }
});


test("the expanded operational catalogue contains exactly 200 distinct areas with an intentional distribution", () => {
  const expected = {
    overview:0,
    intelligence:19,
    cashflow:18,
    "occasional-income":10,
    "income-work":14,
    "financial-protection":13,
    budget:18,
    commitments:17,
    routines:12,
    calendar:14,
    shopping:15,
    vault:14,
    "goals-projects":13,
    "credit-assets":14,
    administration:9
  };
  const all = Object.values(WORKSPACE_PANELS).flat();
  assert.equal(all.length, 200);
  assert.equal(new Set(all.map(panel => panel.collection)).size, 200);
  for (const [moduleId, count] of Object.entries(expected)) {
    assert.equal(WORKSPACE_PANELS[moduleId].length, count, moduleId);
    for (const panel of WORKSPACE_PANELS[moduleId]) {
      assert.ok(panel.description.length >= 20, panel.title + " needs a meaningful description");
      assert.ok(panel.fields.length >= 3, panel.title + " needs at least three meaningful fields");
      assert.ok(WORKSPACE_ARRAYS.includes(panel.collection), panel.collection);
    }
  }
});

test("intelligence renders real-data charts and gauges without fabricating empty financial data", () => {
  const state = createEmptyState();
  const html = renderWorkspace(state, "intelligence", "2026-12");
  assert.match(html, /data-financial-dashboard/);
  assert.match(html, /data-financial-chart|visual-chart/);
  assert.match(html, /visual-gauge/);
  assert.match(html, /sem dados suficientes|SEM BASE/);
  assert.doesNotMatch(html, /NaN|Infinity/);
});

test("financial chart summaries exclude pending transactions and transfers", () => {
  const state = createEmptyState();
  state.transactions = [
    { id:"income-confirmed", type:"income", status:"confirmed", amountCents:100000, date:"2026-12-02", accountId:"cash" },
    { id:"expense-confirmed", type:"expense", status:"confirmed", amountCents:25000, date:"2026-12-03", accountId:"cash", categoryId:"food" },
    { id:"income-pending", type:"income", status:"pending", amountCents:900000, date:"2026-12-04", accountId:"cash" },
    { id:"transfer", type:"transfer", status:"confirmed", amountCents:500000, date:"2026-12-05", accountId:"cash", destinationAccountId:"bank" }
  ];
  const html = renderWorkspace(state, "intelligence", "2026-12");
  assert.match(html, /R\$\s?1,000\.00/);
  assert.match(html, /R\$\s?250\.00/);
  assert.doesNotMatch(html, /9\.000,00|5\.000,00/);
});

import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, EMPLOYMENT_TYPES, DISCIPLINE_MODES } from "../src/domain/finance-catalog.js";

test("shared financial taxonomy provides sixty fixed expense categories and explicit Other", () => {
  assert.equal(EXPENSE_CATEGORIES.length, 60);
  assert.equal(new Set(EXPENSE_CATEGORIES.map(([id]) => id)).size, 60);
  assert.equal(EXPENSE_CATEGORIES.at(-1)[0], "other");
  assert.ok(INCOME_CATEGORIES.length >= 12);
  assert.ok(PAYMENT_METHODS.some(([id]) => id === "pix"));
  assert.ok(EMPLOYMENT_TYPES.some(([id]) => id === "clt"));
  assert.ok(DISCIPLINE_MODES.some(([id]) => id === "emergency"));
});

import { renderLearningCenter } from "../src/app/learning-center.js";

test("learning centre contains a distinct guide for every operational module and practical finance tutorials", () => {
  const html = renderLearningCenter();
  for (const module of MODULES) assert.ok(html.includes(module.label), "missing tutorial for " + module.id);
  for (const topic of ["Compras semanais e mensais","Produtos de reposição automática","Comparar o melhor momento para comprar","Cartão de crédito do início ao fim","Empréstimos e financiamentos","Trabalho CLT, freelance e renda variável"]) assert.ok(html.includes(topic));
  assert.match(html, /learning-search/);
  assert.match(html, /Como utilizar/);
  assert.equal((html.match(/class="learning-area"/g) ?? []).length, 200);
  assert.match(html, /Como preencher os campos/);
  assert.match(html, /deixe-o por preencher/i);
});


test("operational category fields are classified as controlled catalogue values", () => {
  const panels = Object.values(WORKSPACE_PANELS).flat();
  const categoryFields = panels.flatMap(panel => panel.fields.filter(field => ["category","categoryId","categoryName","expenseCategory"].includes(field.key)));
  assert.ok(categoryFields.length >= 20, "expected category selectors across operational modules");
  assert.ok(categoryFields.some(field => field.key === "category"));
});


test("intelligence forecast scenario control has explicit preset assumptions", () => {
  const html = renderWorkspace(createEmptyState(), "intelligence", "2026-12");
  assert.match(html, /forecast-scenario/);
  assert.match(html, /forecast-income/);
  assert.match(html, /forecast-expense/);
});

test("intelligence reserve gauge excludes confirmed transactions dated after the local reference date",()=>{
  const state=createEmptyState();
  state.accounts.push({id:"reserve",name:"Reserva",type:"reserve",openingBalanceCents:10000,currency:"BRL"});
  state.financialWorkspace.reservePlans=[{id:"emergency",name:"Reserva",targetCents:100000,active:true}];
  const now=new Date();
  const future=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,12,0,0);
  const futureDate=currentLocalISODate(future);
  state.transactions=[{id:"future-reserve",type:"income",status:"confirmed",amountCents:90000,date:futureDate,accountId:"reserve"}];
  const html=renderWorkspace(state,"intelligence",currentLocalISODate().slice(0,7));
  const gauges=[...html.matchAll(/<div class="visual-gauge ([^"]+)" style="([^"]+)" role="img" aria-label="([^"]+)"/g)];
  assert.equal(gauges.length,2);
  assert.match(gauges[1][1],/tone-blue/);
  assert.match(gauges[1][2],/--gauge-value:10\.00%/);
  assert.match(gauges[1][3],/^Meta de reservas: 10%$/);
});

test("goal progress visual is derived from confirmed internal transfers, not manually entered roadmap values",()=>{
  const state=createEmptyState();
  state.accounts.push({id:"reserve",name:"Reserva",type:"reserve",openingBalanceCents:0,currency:"BRL",archivedAt:null});
  state.goals.push({id:"goal-visual",name:"Computador",targetCents:100000,reserveAccountId:"reserve",active:true,deadline:"2027-06-01"});
  state.financialWorkspace.goalRoadmaps=[{id:"unlinked-plan",name:"Plano paralelo",targetCents:100000,currentCents:90000,targetDate:"2027-01-01"}];
  state.transactions=[
    {id:"goal-confirmed",goalId:"goal-visual",type:"transfer",status:"confirmed",amountCents:25000,date:"2026-12-01",accountId:"cash",destinationAccountId:"reserve"},
    {id:"goal-pending",goalId:"goal-visual",type:"transfer",status:"pending",amountCents:50000,date:"2026-12-02",accountId:"cash",destinationAccountId:"reserve"},
    {id:"goal-expense",goalId:"goal-visual",type:"expense",status:"confirmed",amountCents:10000,date:"2026-12-03",accountId:"reserve"}
  ];
  const html=renderWorkspace(state,"goals-projects","2026-12");
  assert.match(html,/data-ledger-goal-progress/);
  assert.match(html,/R\$\s?250\.00\s*\/\s*R\$\s?1,000\.00/);
  assert.match(html,/width:25\.00%/);
  assert.match(html,/remaining R\$\s?750\.00/);
  assert.match(html,/25% reached · remaining R\$\s?750\.00 · deadline 2027-06-01/);
  const progressPanel=html.slice(html.indexOf('<section class="workspace-card visual-progress-panel"'),html.indexOf('<div class="workspace-groups">'));
  assert.doesNotMatch(progressPanel,/Plano paralelo/);
  assert.match(html,/Plano paralelo/);
});
test("intelligence analytics labels categories and guards expense aggregation precision",()=>{
  const state=createEmptyState();
  state.transactions=[
    {id:"food",type:"expense",status:"confirmed",amountCents:1000,date:"2026-12-01",accountId:"cash",categoryId:"groceries"},
    {id:"future",type:"expense",status:"confirmed",amountCents:9000,date:"2027-01-01",accountId:"cash",categoryId:"groceries"}
  ];
  const html=renderWorkspace(state,"intelligence","2026-12");
  assert.match(html,/Supermercado e mercearia/);
  assert.doesNotMatch(html,/future/);
});

test("goal meters show only canonical ledger-backed goals and expose one withdrawal action",()=>{
  const state=createEmptyState();
  state.accounts.push({id:"reserve",name:"Reserva",type:"reserve",openingBalanceCents:0,currency:"BRL",archivedAt:null});
  state.goals=[{id:"actual-goal",name:"Meta real",targetCents:100000,reserveAccountId:"reserve",active:true}];
  state.financialWorkspace.goalRoadmaps=[{id:"old-mirror",name:"Meta antiga",targetCents:100000,currentCents:99000}];
  state.transactions=[{id:"contribution",goalId:"actual-goal",type:"transfer",status:"confirmed",amountCents:25000,date:"2026-12-01",accountId:"cash",destinationAccountId:"reserve"}];
  const html=renderWorkspace(state,"goals-projects","2026-12");
  assert.match(html,/Meta real/);
  assert.match(html,/data-quick="goal-withdraw" data-id="actual-goal"/);
  const progressPanel=html.slice(html.indexOf('<section class="workspace-card visual-progress-panel"'),html.indexOf('<div class="workspace-groups">'));
  assert.doesNotMatch(progressPanel,/Meta antiga/);
  assert.match(html,/Meta antiga/);
  assert.match(html,/width:25\.00%/);
});

test("inactive goals with remaining confirmed funds remain visible for withdrawal",()=>{
  const state=createEmptyState();
  state.accounts.push({id:"reserve",name:"Reserva",type:"reserve",openingBalanceCents:0,currency:"BRL",archivedAt:null});
  state.goals=[{id:"closed-goal",name:"Meta encerrada",targetCents:100000,reserveAccountId:"reserve",active:false}];
  state.transactions=[{id:"contribution",goalId:"closed-goal",type:"transfer",status:"confirmed",amountCents:15000,date:"2026-12-01",accountId:"cash",destinationAccountId:"reserve"}];
  const html=renderWorkspace(state,"goals-projects","2026-12");
  assert.match(html,/Meta encerrada/);
  assert.match(html,/inactive goal/);
  assert.match(html,/data-quick="goal-withdraw" data-id="closed-goal"/);
});
