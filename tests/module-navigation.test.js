import test from "node:test";
import assert from "node:assert/strict";
import { MODULES } from "../src/app/module-registry.js";
import { MODULE_GROUPS, assertModuleGroups, getModuleGroup } from "../src/app/navigation/module-groups.js";
import { BANKING_SECTIONS, assertBankingSections, getBankingSection, renderBankingSectionNavigation, renderPrimaryModuleCard, renderModuleContextNavigation, renderSidebarNavigation, renderMobileNavigation } from "../src/app/navigation/module-navigation.js";

const escapeHtml = value => String(value).replace(/[&<>"]/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
}[character]));

test("MONETA exposes ten primary spaces without removing its fifteen existing work areas", () => {
  assert.equal(MODULE_GROUPS.length, 10);
  assert.equal(MODULES.length, 15);
  assert.equal(assertModuleGroups(), true);
  assert.deepEqual(new Set(MODULE_GROUPS.flatMap(group => group.ids)), new Set(MODULES.map(module => module.id)));
});

test("every work area resolves to exactly one primary space", () => {
  for (const module of MODULES) assert.ok(getModuleGroup(module.id), module.id);
  assert.equal(getModuleGroup("commitments").id, "budget");
  assert.equal(getModuleGroup("calendar").id, "routines");
  assert.equal(getModuleGroup("vault").id, "protection");
  assert.equal(getModuleGroup("income-work").id, "cash-flow");
});

test("primary space cards keep merged work areas visible as subordinate shortcuts", () => {
  const html = renderPrimaryModuleCard(MODULE_GROUPS.find(group => group.id === "cash-flow"), 0, escapeHtml);
  assert.match(html, /Cash Flow &amp; Income/);
  assert.match(html, /data-module="occasional-income"/);
  assert.match(html, /data-module="income-work"/);
  assert.match(html, /command-workarea-shortcut/);
});

test("secondary work-area navigation exposes the active destination accessibly", () => {
  const html = renderModuleContextNavigation("commitments", escapeHtml);
  assert.match(html, /Budget &amp; Commitments/);
  assert.match(html, /data-workspace-module="budget"/);
  assert.match(html, /data-workspace-module="commitments"/);
  assert.match(html, /aria-current="page"/);
});

test("desktop navigation is grouped into the five intended product areas", () => {
  const html = renderSidebarNavigation("cashflow", escapeHtml);
  assert.match(html, /Workspace/);
  assert.match(html, /Understand/);
  assert.match(html, /Manage/);
  assert.match(html, /Protect &amp; build/);
  assert.match(html, /Operations/);
  assert.match(html, /aria-current="page"/);
});


test("the five banking tabs group all 15 work areas exactly once", () => {
  assert.equal(assertBankingSections(), true);
  assert.equal(BANKING_SECTIONS.length, 5);
  assert.deepEqual(
    new Set(BANKING_SECTIONS.flatMap(section => section.moduleIds)),
    new Set(MODULES.map(module => module.id))
  );
  for (const module of MODULES) assert.ok(getBankingSection(module.id), module.id);
});

test("banking service tabs expose only the selected area's work areas", () => {
  const html = renderBankingSectionNavigation("commitments", escapeHtml);
  assert.match(html, /Planejamento/);
  assert.match(html, /data-module="budget"/);
  assert.match(html, /data-module="commitments"/);
  assert.match(html, /data-module="routines"/);
  assert.match(html, /data-module="calendar"/);
  assert.match(html, /data-module="goals-projects"/);
  assert.match(html, /aria-current="page"/);
  assert.equal(renderBankingSectionNavigation("credit-assets", escapeHtml), "");
});

test("the mobile drawer keeps all fifteen work areas directly reachable", () => {
  const html = renderMobileNavigation("commitments", escapeHtml);
  const ids = [...html.matchAll(/data-module="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, 15);
  assert.deepEqual(ids, [
    "overview", "intelligence", "cashflow", "occasional-income", "income-work",
    "budget", "commitments", "routines", "calendar", "financial-protection",
    "vault", "goals-projects", "credit-assets", "shopping", "administration"
  ]);
  assert.match(html, /data-command-open-learning/);
  assert.match(html, /id="command-module-search"/);
});
