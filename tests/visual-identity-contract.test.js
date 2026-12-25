import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const foundation = await readFile(new URL("../src/styles/00-foundation-shell.css", import.meta.url), "utf8");
const workspace = await readFile(new URL("../src/styles/10-workspace-components.css", import.meta.url), "utf8");
const navigation = await readFile(new URL("../src/styles/20-command-navigation.css", import.meta.url), "utf8");
const page = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("MONETA uses the shared SOUTHSTAR monochrome design foundations", () => {
  assert.match(foundation, /--bg:#070809/);
  assert.match(foundation, /--surface:#101214/);
  assert.match(foundation, /--radius:16px/);
  assert.match(foundation, /font-family:"Manrope"/);
});

test("workspace cards and the command centre share one considered surface language", () => {
  assert.match(workspace, /\.workspace-card[^{]*\{[^}]*border-radius:var\(--radius\)/);
  assert.match(workspace, /\.module-context-nav/);
  assert.match(navigation, /\.command-center[^{]*\{[^}]*border-radius:23px/);
  assert.match(navigation, /\.command-space-card/);
  assert.doesNotMatch(navigation, /border-radius:27px/);
});

test("MONETA explains its HUB account requirement instead of claiming no account is needed", () => {
  assert.match(page, /SOUTHSTAR/);
  assert.match(page, /id="boot-layer"/);
  assert.doesNotMatch(page, /No account/);
});
