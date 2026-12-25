import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const foundation = await readFile(new URL("../src/styles/00-foundation-shell.css", import.meta.url), "utf8");
const workspace = await readFile(new URL("../src/styles/10-workspace-components.css", import.meta.url), "utf8");
const navigation = await readFile(new URL("../src/styles/20-command-navigation.css", import.meta.url), "utf8");
const page = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("MONETA uses the shared SOUTHSTABR dark, restrained design tokens", () => {
  assert.match(foundation, /--bg:#090a0c/);
  assert.match(foundation, /--surface:#111519/);
  assert.match(foundation, /--line:rgba\(255,255,255,\.12\)/);
  assert.match(foundation, /--radius:5px/);
  assert.match(foundation, /font-family:"Manrope"/);
  assert.match(foundation, /"DM Mono"/);
});

test("workspace cards and the command centre use the same compact surface language", () => {
  assert.match(workspace, /\.workspace-card[^{]*\{[^}]*border-radius:var\(--radius\)/);
  assert.match(workspace, /\.workspace-record[^{]*\{[^}]*border-radius:4px/);
  assert.match(navigation, /\.command-center[^{]*\{[^}]*border-radius:5px/);
  assert.doesNotMatch(navigation, /border-radius:27px/);
});

test("MONETA explains its HUB account requirement instead of claiming no account is needed", () => {
  assert.match(page, /SOUTHSTAR HUB access required/);
  assert.doesNotMatch(page, /No account/);
});
