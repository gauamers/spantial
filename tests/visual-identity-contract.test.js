import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { MODULES, GROUPS } from "../src/moneta/catalog.js";

const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
const shell = await readFile(new URL("../src/bank-shell.css", import.meta.url), "utf8");
const app = await readFile(new URL("../src/moneta/app.js", import.meta.url), "utf8");
const views = await readFile(new URL("../src/moneta/views.js", import.meta.url), "utf8");

test("MONETA boots directly into the manual finance workspace", () => {
  assert.match(page, /<html lang="en-CA">/);
  assert.match(page, /MONETA · Personal finance/);
  assert.match(page, /bank-shell\.css/);
  assert.match(page, /src\/moneta\/app\.js/);
  assert.doesNotMatch(page, /bootstrap\.js|hub-access|boot-layer|supabase|firebase/i);
});

test("the interface uses three primary destinations and no bank-connection controls", () => {
  assert.match(views, /data-nav="home"/);
  assert.match(views, /data-nav="money"/);
  assert.match(views, /data-nav="planning"/);
  assert.match(views, /Accounts & activity/);
  assert.match(views, /Planning & decisions/);
  assert.doesNotMatch(views, /Connect your bank|Open banking|Link financial institution/i);
});

test("the twenty financial work areas have unique identifiers and a grouped directory", () => {
  assert.equal(MODULES.length, 20);
  assert.equal(new Set(MODULES.map(module => module.id)).size, 20);
  assert.equal(GROUPS.reduce((total, group) => total + group.modules.length, 0), 20);
  assert.match(views, /Twenty ways to stay organised/);
});

test("the workspace is local-first and does not request external financial data", () => {
  assert.match(app, /localStorage/);
  assert.match(views, /Export backup/);
  assert.doesNotMatch(app, /\bfetch\s*\(|XMLHttpRequest|supabase|firebase|plaid/i);
  assert.match(page, /type="module"/);
});

test("the visual system has dedicated layouts for clients, plans and forecasts", () => {
  assert.match(shell, /\.client-workbench/);
  assert.match(shell, /\.plan-row/);
  assert.match(shell, /\.forecast-top/);
  assert.match(shell, /@media \(max-width: 600px\)/);
  assert.match(shell, /prefers-reduced-motion/);
  assert.doesNotMatch(shell, /@import|url\(["']?https?:\/\//i);
});
