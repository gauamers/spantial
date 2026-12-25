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

test("the banking dashboard has account tabs, a balance-first home and dedicated settings", async () => {
  const bank = await readFile(new URL("../src/styles/90-app-experience.css", import.meta.url), "utf8");
  assert.match(bank, /\.moneta-finance-tabs/);
  assert.match(bank, /\.bank-balance-card/);
  assert.match(bank, /\.bank-primary-actions/);
  assert.match(bank, /\.bank-activity-row/);
  assert.match(bank, /\.moneta-navigation-drawer/);
  assert.match(bank, /\.moneta-settings-page/);
  assert.match(page, /id="menu-toggle"/);
  assert.match(page, /id="moneta-finance-tabs"/);
  assert.match(page, /id="primary-navigation"/);
  assert.match(page, /id="mobile-bottom-navigation"/);
  assert.match(page, /id="settings-open"/);
  assert.doesNotMatch(page, /id="text-size-(up|down)"/);
});

test("MONETA explains its HUB account requirement instead of claiming no account is needed", () => {
  assert.match(page, /SOUTHSTAR/);
  assert.match(page, /id="boot-layer"/);
  assert.doesNotMatch(page, /No account/);
});
