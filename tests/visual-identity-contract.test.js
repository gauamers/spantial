import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const foundation = await readFile(new URL("../src/styles/00-foundation-shell.css", import.meta.url), "utf8");
const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
const workspace = await readFile(new URL("../src/app/workspace-ui.js", import.meta.url), "utf8");

test("MONETA uses a bright banking palette while retaining its Manrope wordmark", () => {
  assert.match(foundation, /color-scheme:light/);
  assert.match(foundation, /--bg:#f4f5f7/);
  assert.match(foundation, /--surface:#ffffff/);
  assert.match(foundation, /--green:#1e9b63/);
  assert.match(foundation, /--violet:#765fd0/);
  assert.match(foundation, /--orange:#c98a38/);
  assert.match(foundation, /font-family:"Manrope"/);
});

test("the six primary bank destinations replace the global utility rail", async () => {
  const bank = await readFile(new URL("../src/styles/90-app-experience.css", import.meta.url), "utf8");
  const categoryStyles = await readFile(new URL("../src/styles/11-workspace-preview.css", import.meta.url), "utf8");
  assert.equal((page.match(/data-finance-section=/g) || []).length, 6);
  assert.doesNotMatch(page, /mobile-bottom-navigation|moneta-finance-subnav|data-bottom-view/);
  assert.match(page, /data-finance-section="home"/);
  assert.match(page, /data-finance-section="accounts"/);
  assert.match(page, /data-finance-section="activity"/);
  assert.match(page, /data-finance-section="cards"/);
  assert.match(page, /data-finance-section="planning"/);
  assert.match(page, /data-finance-section="more"/);
  assert.doesNotMatch(page, /data-finance-section="business"|Navigate|menu-toggle|command-layer|command-center|command-content|moneta-sidebar|primary-navigation/);
  assert.doesNotMatch(app, /openCommandCenter|closeCommandCenter|renderMobileNavigation|handleCommandContentClick/);
  assert.match(app, /function renderStatementPage\(\)/);
  assert.match(app, /function renderMorePage\(\)/);
  assert.match(bank, /\.moneta-finance-tabs/);
  assert.match(bank, /grid-template-columns:repeat\(6,minmax\(0,1fr\)\)/);
  assert.match(bank, /\.moneta-finance-subnav/);
  assert.match(bank, /\.moneta-more-page/);
  assert.match(bank, /\.bank-primary-actions/);
  assert.match(bank, /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(bank, /\.bank-recommendation/);
  assert.match(bank, /\.bank-money-summary/);
  assert.match(bank, /\.bank-overview-group/);
  assert.match(bank, /\.bank-statement-page/);
  assert.match(categoryStyles, /\.workspace-panel-list/);
  assert.match(categoryStyles, /\.workspace-group-toggle/);
  assert.match(categoryStyles, /\.workspace-record-details-disclosure/);
  assert.doesNotMatch(categoryStyles, /#222222|#1b1b1b/);
  assert.match(workspace, /workspace-panel-list/);
  assert.doesNotMatch(workspace, /workspace-panel-grid/);
});

test("Start exposes a focused action set and contextual recommendations", () => {
  const home = app.slice(app.indexOf('if(id==="overview")'), app.indexOf('if(id==="intelligence")'));
  assert.equal((home.match(/class="bank-primary-action tone-/g) || []).length, 7);
  assert.match(home, /data-add="cashflow"/);
  assert.match(home, /data-add="vault"/);
  assert.match(home, /data-overview-module="credit-assets"/);
  assert.match(home, /data-add="budget"/);
  assert.match(home, /data-transaction-type="transfer"/);
  assert.match(home, /data-add="commitments"/);
  assert.match(home, /data-recommendation-add/);
  assert.match(home, /data-recommendation-dismiss/);
  assert.doesNotMatch(home, /bank-area-directory|24 ACTIONS|data-add-project|data-add-asset/);
});
test("the old drawer and left sidebar are absent rather than hidden", () => {
  assert.doesNotMatch(page, /moneta-sidebar|primary-navigation|command-layer|command-center|menu-toggle/);
  assert.doesNotMatch(app, /openCommandCenter|closeCommandCenter|command-menu-open|backgroundLocked/);
});
