import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const files = [];
async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(target);
    else if (entry.isFile() && entry.name.endsWith(".js")) files.push(target.replaceAll(path.sep, "/"));
  }
}
await collect("src");
const known = new Set(files);
const graph = new Map();
for (const file of files) {
  const source = await readFile(file, "utf8");
  const dependencies = [];
  const pattern = /\b(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
  for (const match of source.matchAll(pattern)) {
    if (!match[1].startsWith(".")) continue;
    const specifier = match[1].endsWith(".js") ? match[1] : match[1] + ".js";
    const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier));
    if (known.has(resolved)) dependencies.push(resolved);
  }
  graph.set(file, [...new Set(dependencies)]);
}
const state = new Map();
const trail = [];
const cycles = [];
function visit(file) {
  state.set(file, 1);
  trail.push(file);
  for (const dependency of graph.get(file) ?? []) {
    if (state.get(dependency) === 1) {
      const start = trail.indexOf(dependency);
      const cycle = [...trail.slice(start), dependency];
      if (!cycles.some(item => item.join(" -> ") === cycle.join(" -> "))) cycles.push(cycle);
    } else if (!state.has(dependency)) visit(dependency);
  }
  trail.pop();
  state.set(file, 2);
}
for (const file of graph.keys()) if (!state.has(file)) visit(file);
const edges = [...graph.values()].reduce((sum, dependencies) => sum + dependencies.length, 0);
console.log(`Import graph: ${files.length} files, ${edges} internal edges, ${cycles.length} cycles.`);
for (const [index, cycle] of cycles.entries()) console.error(`Cycle ${index + 1}: ${cycle.join(" -> ")}`);
if (cycles.length) process.exitCode = 1;
