import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const sourceRoot = path.resolve("src");

async function collectJavaScript(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectJavaScript(file));
    else if (entry.isFile() && entry.name.endsWith(".js")) files.push(file);
  }
  return files.sort();
}

function localImports(source) {
  const imports = [];
  const pattern = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?["']([^"']+)["']/g;
  for (const match of source.matchAll(pattern)) {
    if (match[1].startsWith(".")) imports.push(match[1]);
  }
  return imports;
}

test("source modules resolve every relative import without URL cache-busting identities", async () => {
  const files = await collectJavaScript(sourceRoot);
  assert.ok(files.length > 0);
  const known = new Set(files.map(file => path.resolve(file)));
  for (const file of files) {
    const source = await readFile(file, "utf8");
    const imports = localImports(source);
    assert.equal(new Set(imports).size, imports.length, file + " has duplicate local import specifiers");
    for (const specifier of imports) {
      assert.equal(/[?#]/.test(specifier), false, file + " uses a query/hash in a local module import: " + specifier);
      const target = path.resolve(path.dirname(file), specifier);
      assert.equal(known.has(target), true, file + " references a missing local module: " + specifier);
    }
  }
});

test("domain modules do not depend on presentation or infrastructure modules", async () => {
  const files = await collectJavaScript(path.join(sourceRoot, "domain"));
  for (const file of files) {
    const source = await readFile(file, "utf8");
    for (const specifier of localImports(source)) {
      const target = path.resolve(path.dirname(file), specifier);
      assert.equal(target.startsWith(path.join(sourceRoot, "app") + path.sep), false,
        file + " imports presentation code: " + specifier);
      assert.equal(target.startsWith(path.join(sourceRoot, "infrastructure") + path.sep), false,
        file + " imports infrastructure code: " + specifier);
    }
  }
});

test("source import graph contains no circular module dependencies", async () => {
  const files = await collectJavaScript(sourceRoot);
  const known = new Set(files.map(file => path.resolve(file)));
  const graph = new Map();
  for (const file of files) {
    const source = await readFile(file, "utf8");
    graph.set(path.resolve(file), localImports(source)
      .map(specifier => path.resolve(path.dirname(file), specifier))
      .filter(target => known.has(target)));
  }
  const active = new Set();
  const complete = new Set();
  function visit(file, trail) {
    if (active.has(file)) {
      const start = trail.indexOf(file);
      throw new Error("Circular dependency: " + [...trail.slice(start), file].map(item => path.relative(sourceRoot, item)).join(" -> "));
    }
    if (complete.has(file)) return;
    active.add(file);
    for (const target of graph.get(file) ?? []) visit(target, [...trail, file]);
    active.delete(file);
    complete.add(file);
  }
  for (const file of graph.keys()) visit(file, []);
});
