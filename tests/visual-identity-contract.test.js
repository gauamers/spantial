import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const foundation = await readFile(new URL("../src/styles/00-foundation-shell.css", import.meta.url), "utf8");
const workspace = await readFile(new URL("../src/styles/10-workspace-components.css", import.meta.url), "utf8");
const navigation = await readFile(new URL("../src/styles/20-command-navigation.css", import.meta.url), "utf8");
const page = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("MONETA uses the rebuilt SOUTHSTAR Atlas foundations", () => {
  assert.match(foundation, /--bg:#080b0d/);
  assert.match(foundation, /--surface:#10161a/);
  assert.match(foundation, /--radius:18px/);
  assert.match(foundation, /font-family:"Manrope"/);
});

test("desktop navigation, mobile drawer and Settings share the new application design", async () => {
  const atlas = await readFile(new URL("../src/styles/90-app-experience.css", import.meta.url), "utf8");
  assert.match(atlas, /\.moneta-sidebar-navigation|\.moneta-sidebar/);
  assert.match(atlas, /\.moneta-navigation-drawer/);
  assert.match(atlas, /\.moneta-settings-page/);
  assert.match(atlas, /\.moneta-overview-hero/);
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
