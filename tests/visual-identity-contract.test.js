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

test("Start owns the five upper bank tabs and the bottom bar contains four global utilities", async () => {
  const bank = await readFile(new URL("../src/styles/90-app-experience.css", import.meta.url), "utf8");
  const categoryStyles = await readFile(new URL("../src/styles/11-workspace-preview.css", import.meta.url), "utf8");
  assert.equal((page.match(/data-finance-section=/g) || []).length, 5);
  assert.equal((page.match(/data-bottom-view=/g) || []).length, 4);
  assert.match(page, /data-bottom-view="start"/);
  assert.match(page, /data-bottom-view="statement"/);
  assert.match(page, /data-bottom-view="learn"/);
  assert.match(page, /data-bottom-view="settings"/);
  assert.doesNotMatch(page, /id="statement-open"|id="learning-open"|id="settings-open"/);
  assert.match(bank, /\.moneta-mobile-bottom-navigation\{\s*position:fixed/);
  assert.match(page, /id="moneta-finance-subnav"/);
  assert.doesNotMatch(page, /Navigate|menu-toggle|command-layer|command-center|command-content|moneta-sidebar|primary-navigation/);
  assert.doesNotMatch(app, /openCommandCenter|closeCommandCenter|renderMobileNavigation|handleCommandContentClick/);
  assert.match(app, /function renderStatementPage\(\)/);
  assert.match(app, /function handleBottomNavigationClick\(event\)/);
  assert.match(bank, /\.moneta-finance-tabs/);
  assert.match(bank, /\.moneta-finance-subnav/);
  assert.match(bank, /\.bank-primary-actions/);
  assert.match(bank, /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(bank, /\.bank-area-directory-grid/);
  assert.match(bank, /\.bank-money-summary/);
  assert.match(bank, /\.bank-overview-group/);
  assert.match(bank, /\.bank-statement-page/);
  assert.match(categoryStyles, /\.workspace-panel-list/);
  assert.match(categoryStyles, /\.workspace-field-summary/);
  assert.doesNotMatch(categoryStyles, /#222222|#1b1b1b/);
  assert.match(workspace, /workspace-panel-list/);
  assert.doesNotMatch(workspace, /workspace-panel-grid/);
});

test("the 24 home shortcuts lead to distinct actions and task destinations", () => {
  const home = app.slice(app.indexOf('if(id==="overview")'), app.indexOf('if(id==="intelligence")'));
  assert.equal((home.match(/class="bank-primary-action /g) || []).length, 24);
  assert.match(home, /data-add="cashflow"/);
  assert.match(home, /data-add="vault"/);
  assert.match(home, /data-overview-module="credit-assets"/);
  assert.match(home, /data-add="budget"/);
  assert.match(home, /data-transaction-type="transfer"/);
  assert.match(home, /data-transaction-type="income"/);
  assert.match(home, /data-add="credit-assets"/);
  assert.match(home, /data-add-project="1"/);
  assert.match(home, /data-add-asset="1"/);
  assert.match(home, /data-bottom-view="statement"/);
  assert.match(home, /data-bottom-view="settings"/);
  assert.match(home, /data-bottom-view="learn"/);
  assert.match(home, /bank-area-directory/);
  assert.doesNotMatch(home, /bank-section-card|bank-money-card/);
});

test("the old drawer and left sidebar are absent rather than hidden", () => {
  assert.doesNotMatch(page, /moneta-sidebar|primary-navigation|command-layer|command-center|menu-toggle/);
  assert.doesNotMatch(app, /openCommandCenter|closeCommandCenter|command-menu-open|backgroundLocked/);
});
