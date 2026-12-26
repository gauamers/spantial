import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
const shell = await readFile(new URL("../src/bank-shell.css", import.meta.url), "utf8");

test("MONETA boots directly into a standalone banking environment", () => {
  assert.match(page, /<html lang="en-CA">/);
  assert.match(page, /MONETA · Personal banking/);
  assert.match(page, /bank-shell\.css/);
  assert.doesNotMatch(page, /bootstrap\.js|hub-access|boot-layer|financial engine|data-api|supabase|firebase/i);
});

test("the shell has exactly three primary destinations and a separate More control", () => {
  assert.equal((page.match(/class="nav-item(?: active)?"/g) || []).length, 3);
  assert.match(page, /Home/);
  assert.match(page, /Accounts/);
  assert.match(page, /Planning/);
  assert.match(page, /More, settings area/);
  assert.match(page, /Notifications/);
});

test("the account balance is the only financial information shown", () => {
  assert.match(page, /ACCOUNT BALANCE/);
  assert.match(page, /R\$ 0,00/);
  assert.match(page, /Personal account/);
  assert.doesNotMatch(page, /transaction|investment|credit card|cashback|statement|forecast|income|expense|transfer|loan|debt/i);
  assert.doesNotMatch(page, /<form|<input|<select|<textarea/i);
});

test("the new shell has no application scripts or external asset dependencies", () => {
  assert.doesNotMatch(page, /<script|https?:\/\//i);
  assert.doesNotMatch(shell, /@import|url\(["']?https?:\/\//i);
  assert.match(shell, /\.balance-card/);
  assert.match(shell, /@media\(max-width:640px\)/);
  assert.match(shell, /prefers-reduced-motion/);
});
