import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const foundation = await readFile(new URL("../src/styles/00-foundation-shell.css", import.meta.url), "utf8");
const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
const hubMap = await readFile(new URL("../src/app/navigation/banking-hubs.js", import.meta.url), "utf8");
const hubRenderer = await readFile(new URL("../src/app/banking-hub-renderer.js", import.meta.url), "utf8");
const financialRecords = await readFile(new URL("../src/app/financial-records-renderer.js", import.meta.url), "utf8");
const workspace = await readFile(new URL("../src/app/workspace-ui.js", import.meta.url), "utf8");
const bank = await readFile(new URL("../src/styles/90-app-experience.css", import.meta.url), "utf8");
const premiumBank = await readFile(new URL("../src/styles/95-banking-premium.css", import.meta.url), "utf8");
const dashboards = await readFile(new URL("../src/styles/96-banking-dashboards.css", import.meta.url), "utf8");
const hubs = await readFile(new URL("../src/styles/97-banking-hubs.css", import.meta.url), "utf8");
const stylesheet = await readFile(new URL("../src/styles.css", import.meta.url), "utf8");

test("MONETA retains a bright banking palette and Manrope typography", () => {
  assert.match(foundation, /color-scheme:light/);
  assert.match(foundation, /--bg:#f4f5f7/);
  assert.match(foundation, /--surface:#ffffff/);
  assert.match(foundation, /--green:#1e9b63/);
  assert.match(foundation, /font-family:"Manrope"/);
});

test("the main shell exposes Home, Accounts and Planning with a separate More action", () => {
  assert.equal((page.match(/data-finance-section=/g) || []).length, 3);
  assert.match(page, /data-finance-section="home"/);
  assert.match(page, /data-finance-section="accounts" data-module="vault"/);
  assert.match(page, /data-finance-section="planning"/);
  assert.match(page, /id="moneta-user-name"/);
  assert.match(page, /data-open-notifications/);
  assert.match(page, /class="moneta-header-more" data-open-more/);
  assert.doesNotMatch(page, /data-finance-section="activity"|data-finance-section="cards"|data-finance-section="more"|Navigate|moneta-sidebar|primary-navigation/);
});

test("Home shortcuts route into full financial centres rather than opening single-action forms", () => {
  const start = app.indexOf('if(id==="overview"){');
  const end = app.indexOf('if(id==="budget"){', start);
  const home = app.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.equal((home.match(/class="bank-primary-action tone-/g) || []).length, 7);
  assert.match(home, /data-overview-module="cashflow"/);
  assert.match(home, /data-overview-module="income-work"/);
  assert.match(home, /data-overview-module="commitments"/);
  assert.match(home, /data-overview-module="goals-projects"/);
  assert.match(home, /data-overview-module="credit-assets"/);
  assert.match(home, /data-overview-module="intelligence"/);
  assert.match(home, /class="moneta-promo-card moneta-promo-transfer" data-overview-module="cashflow"/);
  assert.match(home, /data-hub-destination="cashflow" data-hub-tab-target="statement"/);
  assert.doesNotMatch(home, /data-add=/);
});

test("all feature destinations render as contextual hubs with dedicated inner tabs", () => {
  assert.match(app, /import \{ renderBankingHub \} from "\.\/app\/banking-hub-renderer\.js"/);
  assert.match(app, /const primaryDashboard=active==="overview"\|\|isBankingHubModule\(active\)/);
  assert.match(app, /data-hub-tab/);
  assert.match(app, /data-hub-destination="vault" data-hub-tab-target="assets"/);
  assert.match(hubRenderer, /Assets & property/);
  assert.match(hubRenderer, /data-revalue-asset/);
  assert.match(hubMap, /"credit-assets"/);
  assert.match(hubMap, /"commitments"/);
  assert.match(hubMap, /"goals-projects"/);
  assert.match(hubRenderer, /Statements/);
  assert.match(hubRenderer, /Instalments/);
  assert.match(hubRenderer, /Smart forecast/);
  assert.match(hubRenderer, /Payment history/);
  assert.match(hubRenderer, /Income sources/);
  assert.match(hubRenderer, /Data integrity/);
  assert.match(hubRenderer, /renderStatementPage\(\)/);
  assert.match(hubRenderer, /RECORDED FUTURE OBLIGATIONS/);
});

test("the unified hub style layer is imported and defines responsive bank components", () => {
  assert.match(stylesheet, /97-banking-hubs\.css/);
  assert.match(bank, /\.moneta-finance-tabs/);
  assert.match(premiumBank, /\.moneta-promo-card/);
  assert.match(premiumBank, /\.moneta-header-more/);
  assert.match(dashboards, /images\.unsplash\.com/);
  assert.match(hubs, /\.moneta-hub-tabs/);
  assert.match(hubs, /\.hub-credit-card/);
  assert.match(hubs, /\.hub-content-panel/);
  assert.match(hubs, /@media\(max-width:680px\)/);
  assert.doesNotMatch(workspace, /workspace-group-toggle|data-workspace-section=/);
});

test("All records uses the unified register and never renders the legacy workspace catalogue", () => {
  assert.ok(app.includes('import { renderFinancialRecords }'));
  assert.ok(app.includes('renderFinancialRecords(active'));
  assert.ok(app.includes('data-open-record-picker'));
  assert.ok(!app.includes('renderWorkspace(state,active,month)'));
  assert.ok(financialRecords.includes('data-record-register'));
  assert.ok(financialRecords.includes('data-workspace-edit'));
  assert.ok(financialRecords.includes('data-workspace-delete'));
  assert.ok(financialRecords.includes('data-open-record-picker'));
  assert.ok(!financialRecords.includes('workspace-card'));
  assert.ok(!financialRecords.includes('workspace-group'));
  assert.ok(workspace.includes('getWorkspacePanel'));
  assert.ok(workspace.includes('getWorkspaceItems'));
  assert.ok(!workspace.includes('renderWorkspace'));
});
