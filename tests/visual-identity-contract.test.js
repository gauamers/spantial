import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const foundation = await readFile(new URL("../src/styles/00-foundation-shell.css", import.meta.url), "utf8");
const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
const workspace = await readFile(new URL("../src/app/workspace-ui.js", import.meta.url), "utf8");
const bank = await readFile(new URL("../src/styles/90-app-experience.css", import.meta.url), "utf8");
const premiumBank = await readFile(new URL("../src/styles/95-banking-premium.css", import.meta.url), "utf8");
const dashboards = await readFile(new URL("../src/styles/96-banking-dashboards.css", import.meta.url), "utf8");

test("MONETA retains its bright banking palette and Manrope typography", () => {
  assert.match(foundation, /color-scheme:light/);
  assert.match(foundation, /--bg:#f4f5f7/);
  assert.match(foundation, /--surface:#ffffff/);
  assert.match(foundation, /--green:#1e9b63/);
  assert.match(foundation, /font-family:"Manrope"/);
});

test("the banking shell exposes Home, Accounts and Planning with a separate More button", () => {
  assert.equal((page.match(/data-finance-section=/g) || []).length, 3);
  assert.match(page, /data-finance-section="home"/);
  assert.match(page, /data-finance-section="accounts"/);
  assert.match(page, /data-finance-section="planning"/);
  assert.match(page, /id="moneta-user-name"/);
  assert.match(page, /data-open-notifications/);
  assert.match(page, /data-open-more/);
  assert.match(page, /class="moneta-header-more" data-open-more/);
  assert.match(page, />Accounts<\/button>/);
  assert.doesNotMatch(page, /data-finance-section="activity"|data-finance-section="cards"|data-finance-section="more"|Navigate|moneta-sidebar|primary-navigation/);
  assert.match(app, /function renderStatementPage\(\)/);
  assert.match(app, /function renderMorePage\(\)/);
  assert.match(app, /moneta-promo-strip/);
  assert.match(app, /moneta-accounts-hub/);
  assert.match(app, /Everything, in its right place/);
  assert.match(app, /moneta-planning-hub/);
  assert.match(app, /planning-dashboard-grid/);
  assert.match(app, /accounts-card-grid/);
  assert.match(app, /const primaryDashboard=/);
  assert.match(app, /data-bottom-view="statement"/);
  assert.match(app, /moneta-planning-dashboard/);
  assert.match(app, /moneta-inline-form-shell/);
  assert.match(bank, /\.moneta-finance-tabs/);
  assert.match(bank, /\.moneta-promo-card/);
  assert.match(bank, /\.moneta-header-icon/);
  assert.match(bank, /\.moneta-card-cycle-grid/);
  assert.match(bank, /\.moneta-inline-form-shell/);
  assert.match(bank, /\.workspace-group-heading/);
  assert.match(premiumBank, /\.moneta-header-more/);
  assert.match(premiumBank, /\.moneta-accounts-hero/);
  assert.match(premiumBank, /\.moneta-bank-account-list/);
  assert.match(premiumBank, /\.moneta-more-intro-action/);
  assert.match(dashboards, /\.moneta-accounts-cover/);
  assert.match(dashboards, /\.moneta-planning-cover/);
  assert.match(dashboards, /images\.unsplash\.com/);
  assert.match(dashboards, /\.planning-story-row/);
  assert.match(dashboards, /\.account-cycle-grid/);
  assert.doesNotMatch(workspace, /workspace-group-toggle|data-workspace-section=/);
  assert.match(workspace, /workspace-panel-list/);
});

test("Home presents distinct everyday banking shortcuts and contextual recommendations", () => {
  const home = app.slice(app.indexOf('if(id==="overview")'), app.indexOf('if(id==="cashflow")'));
  assert.equal((home.match(/class="bank-primary-action tone-/g) || []).length, 7);
  assert.match(home, /data-add="cashflow"/);
  assert.match(home, /data-transaction-type="transfer"/);
  assert.match(home, /data-transaction-type="income"/);
  assert.match(home, /data-overview-module="credit-assets"/);
  assert.match(home, /data-overview-module="financial-protection"/);
  assert.match(home, /data-overview-module="goals-projects"/);
  assert.match(home, /data-recommendation-add/);
  assert.match(home, /data-recommendation-dismiss/);
});
