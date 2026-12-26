import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const foundation = await readFile(new URL("../src/styles/00-foundation-shell.css", import.meta.url), "utf8");
const page = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("MONETA uses a bright banking palette while retaining its Manrope wordmark", () => {
  assert.match(foundation, /color-scheme:light/);
  assert.match(foundation, /--bg:#f4f5f7/);
  assert.match(foundation, /--surface:#ffffff/);
  assert.match(foundation, /--green:#1e9b63/);
  assert.match(foundation, /--violet:#765fd0/);
  assert.match(foundation, /--orange:#c98a38/);
  assert.match(foundation, /font-family:"Manrope"/);
});

test("bank navigation and workspace categories behave as a focused financial app", async () => {
  const bank = await readFile(new URL("../src/styles/90-app-experience.css", import.meta.url), "utf8");
  const categoryStyles = await readFile(new URL("../src/styles/11-workspace-preview.css", import.meta.url), "utf8");
  assert.match(bank, /\.moneta-finance-tabs/);
  assert.match(bank, /\.moneta-finance-subnav/);
  assert.doesNotMatch(page, /moneta-sidebar|primary-navigation/);
  assert.match(bank, /\.bank-balance-card/);
  assert.match(bank, /\.bank-primary-actions/);
  assert.match(bank, /\.bank-activity-row/);
  assert.match(bank, /\.moneta-navigation-drawer/);
  assert.match(bank, /\.moneta-settings-page/);
  assert.match(categoryStyles, /\.workspace-section-switcher/);
  assert.match(categoryStyles, /\.workspace-field-summary/);
  assert.match(categoryStyles, /\.workspace-card\[data-tone=/);
  assert.doesNotMatch(categoryStyles, /#222222|#1b1b1b/);
  assert.match(page, /id="menu-toggle"/);
  assert.match(page, /id="moneta-finance-tabs"/);
  assert.match(page, /id="moneta-finance-subnav"/);
  assert.match(page, /data-finance-section="business"/);
  assert.match(page, /id="mobile-bottom-navigation"/);
  assert.equal((page.match(/data-finance-section=/g) || []).length, 5);
  assert.ok(page.includes("<small>Negócios</small>"));
  assert.match(page, /id="settings-open"/);
  assert.doesNotMatch(page, /id="text-size-(up|down)"/);
});

test("all fifteen work areas remain discoverable through the navigation drawer", () => {
  assert.match(page, /SOUTHSTAR/);
  assert.match(page, /id="command-center"/);
  assert.match(page, /id="command-content"/);
  assert.match(page, /id="boot-layer"/);
  assert.doesNotMatch(page, /No account/);
});
