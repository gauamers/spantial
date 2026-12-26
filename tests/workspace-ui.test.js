import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { MODULES } from "../src/app/module-registry.js";
import { WORKSPACE_ARRAYS, createEmptyFinancialWorkspace } from "../src/domain/financial-workspace.js";
import { createEmptyState } from "../src/domain/financial-state.js";
import { WORKSPACE_PANELS, getWorkspacePanel, getWorkspaceItems } from "../src/app/workspace-ui.js";
import { validateFieldDefinitions } from "../src/app/forms/field-contracts.js";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, EMPLOYMENT_TYPES, DISCIPLINE_MODES } from "../src/domain/finance-catalog.js";
import { renderLearningCenter } from "../src/app/learning-center.js";

test("workspace-ui is a record/form registry, not a legacy page renderer", async () => {
  const source = await readFile(new URL("../src/app/workspace-ui.js", import.meta.url), "utf8");
  assert.match(source, /export function getWorkspacePanel/);
  assert.match(source, /export function getWorkspaceItems/);
  assert.doesNotMatch(source, /renderWorkspace|renderPanel|workspace-group|workspace-card/);
});

test("all fifteen registered destinations are covered without assigning an operational catalogue to Home", () => {
  assert.equal(MODULES.length, 15);
  assert.equal(WORKSPACE_PANELS.overview.length, 0);
  for (const module of MODULES) {
    assert.ok(Object.hasOwn(WORKSPACE_PANELS, module.id), "missing record registry for " + module.id);
    if (module.id !== "overview") assert.ok(WORKSPACE_PANELS[module.id].length >= 6, module.id + " needs contextual record types");
  }
});

test("every operational form maps to a persistent collection and shared field contract", () => {
  const state = createEmptyState();
  for (const [moduleId, panels] of Object.entries(WORKSPACE_PANELS)) {
    assert.ok(MODULES.some(module => module.id === moduleId), moduleId);
    for (const panel of panels) {
      assert.ok(WORKSPACE_ARRAYS.includes(panel.collection), moduleId + ": " + panel.collection);
      assert.ok(Array.isArray(state.financialWorkspace[panel.collection]), panel.collection);
      assert.equal(getWorkspacePanel("workspace." + panel.collection), panel);
      assert.deepEqual(getWorkspaceItems(state, "workspace." + panel.collection), []);
      assert.ok(panel.fields.length >= 2, panel.title);
      assert.doesNotThrow(() => validateFieldDefinitions(panel.fields), panel.title);
    }
  }
});

test("the 200 saved record types have unique collections and an intentional module distribution", () => {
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
      assert.ok(panel.fields.length >= 3, panel.title + " needs at least three fields");
      assert.ok(WORKSPACE_ARRAYS.includes(panel.collection), panel.collection);
      assert.ok(panel.group, panel.title + " needs a contextual group");
    }
  }
});

test("the life checklist owns its thirty single-choice classifications", () => {
  const state = createEmptyState();
  const expected = ["lifeAdminChecklist","decisionComparisons","cashPositionChecks","sideGigCatalogue","interviewPreparation","contingencyPlans","savingRules","householdProviders","annualRenewalTracker","schoolCalendarItems","productComparisons","reserveLayers","goalActionPlans","creditOfferComparisons","archiveIndex"];
  for (const collection of expected) {
    assert.ok(getWorkspacePanel("workspace." + collection), "missing panel " + collection);
    assert.ok(Array.isArray(state.financialWorkspace[collection]));
  }
  const lifeChecklist = getWorkspacePanel("workspace.lifeAdminChecklist");
  const classification = lifeChecklist.fields.find(field => field.key === "checklistTags");
  assert.ok(classification);
  assert.equal(classification.type, "select");
  assert.equal(classification.options.length, 30);
  assert.equal(Object.values(WORKSPACE_PANELS).flat().some(panel => panel.fields.some(field => field.type === "multiselect")), false);
  for (const collection of ["monthClosures","upcomingExpenseRegister","analysisReviews","jobOffers","cashPositionChecks","decisionComparisons"]) {
    const panel = getWorkspacePanel("workspace." + collection);
    assert.ok(panel);
    assert.equal(panel.fields.some(field => field.key === "checklistTags"), false);
  }
});

test("new operational collections survive normalisation defaults", () => {
  const workspace = createEmptyFinancialWorkspace();
  for (const key of ["reservePlans", "budgetProfiles", "alertProfiles", "analysisReviews", "protectionScenarios", "financialClosures"]) {
    assert.deepEqual(workspace[key], []);
  }
});

test("shared financial taxonomy remains fixed and explicit", () => {
  assert.equal(EXPENSE_CATEGORIES.length, 60);
  assert.equal(new Set(EXPENSE_CATEGORIES.map(([id]) => id)).size, 60);
  assert.equal(EXPENSE_CATEGORIES.at(-1)[0], "other");
  assert.ok(INCOME_CATEGORIES.length >= 12);
  assert.ok(PAYMENT_METHODS.some(([id]) => id === "pix"));
  assert.ok(EMPLOYMENT_TYPES.some(([id]) => id === "clt"));
  assert.ok(DISCIPLINE_MODES.some(([id]) => id === "emergency"));
});

test("the learning centre retains practical guidance for every registered module", () => {
  const html = renderLearningCenter();
  for (const module of MODULES) assert.ok(html.includes(module.label), "missing tutorial for " + module.id);
  for (const topic of ["Compras semanais e mensais","Produtos de reposição automática","Comparar o melhor momento para comprar","Cartão de crédito do início ao fim","Empréstimos e financiamentos","Trabalho CLT, freelance e renda variável"]) assert.ok(html.includes(topic));
  assert.match(html, /learning-search/);
  assert.match(html, /Como utilizar/);
  assert.equal((html.match(/class="learning-area"/g) ?? []).length, 200);
});
