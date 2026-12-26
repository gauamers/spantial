import test from "node:test";
import assert from "node:assert/strict";
import { MODULES } from "../src/app/module-registry.js";
import {
  BANKING_SECTIONS,
  assertBankingSections,
  getBankingSection,
  renderBankingSectionNavigation
} from "../src/app/navigation/module-navigation.js";

test("three primary banking destinations classify every work area exactly once", () => {
  assert.equal(BANKING_SECTIONS.length, 3);
  assert.equal(MODULES.length, 15);
  assert.equal(assertBankingSections(), true);
  const ids = BANKING_SECTIONS.flatMap(section => section.moduleIds);
  assert.equal(ids.length, MODULES.length);
  assert.equal(new Set(ids).size, MODULES.length);
  assert.deepEqual(new Set(ids), new Set(MODULES.map(module => module.id)));
});

test("every work area belongs to exactly one of Home, Accounts or Planning", () => {
  for (const module of MODULES) {
    const matches = BANKING_SECTIONS.filter(section => section.moduleIds.includes(module.id));
    assert.equal(matches.length, 1, module.id);
    assert.equal(getBankingSection(module.id)?.moduleIds.includes(module.id), true);
  }
});

test("accounts, cards and statements are grouped under Accounts", () => {
  assert.equal(getBankingSection("overview")?.id, "home");
  assert.equal(getBankingSection("vault")?.id, "accounts");
  assert.equal(getBankingSection("credit-assets")?.id, "accounts");
  assert.equal(getBankingSection("cashflow")?.id, "accounts");
  assert.equal(BANKING_SECTIONS.find(section => section.id === "accounts")?.defaultModule, "credit-assets");
  assert.equal(getBankingSection("occasional-income")?.id, "planning");
  assert.equal(getBankingSection("income-work")?.id, "planning");
  assert.equal(getBankingSection("budget")?.id, "planning");
  assert.equal(getBankingSection("commitments")?.id, "planning");
  assert.equal(getBankingSection("shopping")?.id, "planning");
  assert.equal(getBankingSection("administration")?.id, "planning");
});

test("banking areas do not create a second row of module tabs", () => {
  for (const module of MODULES) {
    assert.equal(renderBankingSectionNavigation(module.id), "");
  }
});

test("unknown module identifiers do not create an unclassified navigation section", () => {
  assert.equal(getBankingSection("not-a-module"), null);
  assert.equal(renderBankingSectionNavigation("not-a-module"), "");
});
