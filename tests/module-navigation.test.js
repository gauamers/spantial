import test from "node:test";
import assert from "node:assert/strict";
import { MODULES } from "../src/app/module-registry.js";
import {
  BANKING_SECTIONS,
  assertBankingSections,
  getBankingSection,
  renderBankingSectionNavigation
} from "../src/app/navigation/module-navigation.js";

const escapeHtml = value => String(value).replace(/[&<>"]/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
}[character]));

test("the three primary banking destinations contain every one of the fifteen work areas exactly once", () => {
  assert.equal(BANKING_SECTIONS.length, 3);
  assert.equal(MODULES.length, 15);
  assert.equal(assertBankingSections(), true);
  const ids = BANKING_SECTIONS.flatMap(section => section.moduleIds);
  assert.equal(ids.length, 15);
  assert.equal(new Set(ids).size, 15);
  assert.deepEqual(new Set(ids), new Set(MODULES.map(module => module.id)));
});

test("every work area belongs to exactly one banking section", () => {
  for (const module of MODULES) {
    const matches = BANKING_SECTIONS.filter(section => section.moduleIds.includes(module.id));
    assert.equal(matches.length, 1, module.id);
    assert.equal(getBankingSection(module.id)?.moduleIds.includes(module.id), true);
  }
});

test("the selected upper tab exposes only its own secondary services", () => {
  const html = renderBankingSectionNavigation("commitments", escapeHtml);
  assert.match(html, /Planejamento/);
  assert.match(html, /data-module="budget"/);
  assert.match(html, /data-module="commitments"/);
  assert.match(html, /data-module="routines"/);
  assert.match(html, /data-module="calendar"/);
  assert.match(html, /data-module="goals-projects"/);
  assert.match(html, /aria-current="page"/);
  assert.doesNotMatch(html, /data-module="cashflow"/);
});

test("Home and More map to their intended personal banking areas", () => {
  assert.equal(getBankingSection("overview")?.id, "home");
  assert.equal(getBankingSection("vault")?.id, "home");
  assert.equal(getBankingSection("cashflow")?.id, "activity");
  assert.equal(getBankingSection("credit-assets")?.id, "home");
  assert.equal(getBankingSection("budget")?.id, "planning");
  assert.equal(getBankingSection("shopping")?.id, "planning");
  assert.equal(getBankingSection("administration")?.id, "planning");
  assert.match(renderBankingSectionNavigation("shopping", escapeHtml), /data-module="administration"/);
});
test("a one-module bank section does not invent a redundant second row", () => {
  assert.equal(renderBankingSectionNavigation("credit-assets", escapeHtml), "");
});

test("unknown module identifiers do not create an unclassified navigation section", () => {
  assert.equal(getBankingSection("not-a-module"), null);
  assert.equal(renderBankingSectionNavigation("not-a-module", escapeHtml), "");
});
