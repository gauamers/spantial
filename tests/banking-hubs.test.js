import test from "node:test";
import assert from "node:assert/strict";
import { MODULES } from "../src/app/module-registry.js";
import {
  BANKING_HUB_MODULE_IDS,
  HUB_DEFAULT_TAB_BY_MODULE,
  getHubDefaultTab,
  isBankingHubModule
} from "../src/app/navigation/banking-hubs.js";
import { getBankingSection } from "../src/app/navigation/module-navigation.js";

test("every operational destination except Home is assigned to one feature hub", () => {
  assert.equal(BANKING_HUB_MODULE_IDS.length, MODULES.length - 1);
  assert.equal(new Set(BANKING_HUB_MODULE_IDS).size, BANKING_HUB_MODULE_IDS.length);
  assert.equal(isBankingHubModule("overview"), false);
  for (const module of MODULES.filter(item => item.id !== "overview")) {
    assert.equal(isBankingHubModule(module.id), true, module.id);
    assert.equal(typeof getHubDefaultTab(module.id), "string");
    assert.ok(getBankingSection(module.id), module.id);
  }
});

test("Cards, Accounts, Activity, Payments, Savings and Income have deliberate starting tabs", () => {
  assert.equal(getHubDefaultTab("credit-assets"), "overview");
  assert.equal(getHubDefaultTab("vault"), "overview");
  assert.equal(getHubDefaultTab("cashflow"), "activity");
  assert.equal(getHubDefaultTab("commitments"), "overview");
  assert.equal(getHubDefaultTab("goals-projects"), "goals");
  assert.equal(getHubDefaultTab("income-work"), "sources");
  assert.equal(getHubDefaultTab("occasional-income"), "forecast");
});

test("every hub module has a default tab and unknown IDs safely fall back", () => {
  for (const moduleId of BANKING_HUB_MODULE_IDS) {
    assert.ok(HUB_DEFAULT_TAB_BY_MODULE[moduleId], moduleId);
  }
  assert.equal(getHubDefaultTab("unknown-module"), "overview");
});
