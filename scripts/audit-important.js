import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import postcss from "postcss";

const ROOT = process.cwd();
const SOURCE_ROOT = path.join(ROOT, "src");
const ENTRY = path.join(SOURCE_ROOT, "styles.css");
const OUTPUT = path.join(ROOT, "SPANTIAL_IMPORTANT_INVENTORY.csv");
const fields = [
  "occurrence", "file", "line", "selector", "at_rule_context", "declaration",
  "stylesheet_order", "same_selector_property_context_count",
  "same_value_peer_count", "different_value_peer_count", "conflict_evidence",
  "original_reason", "solution", "verification_status"
];

async function listCssFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listCssFiles(target));
    else if (entry.isFile() && entry.name.endsWith(".css")) files.push(target);
  }
  return files;
}

function csvCell(value) {
  const text = String(value ?? "");
  return '"' + text.replaceAll('"', '""') + '"';
}

function relativePath(absolutePath) {
  return path.relative(ROOT, absolutePath).split(path.sep).join("/");
}

function declarationContext(declaration) {
  let selector = "(at-rule declaration)";
  if (declaration.parent?.type === "rule") selector = declaration.parent.selector;
  else {
    let rule = declaration.parent;
    while (rule && rule.type !== "rule" && rule.type !== "root") rule = rule.parent;
    if (rule?.type === "rule") selector = rule.selector;
    else if (declaration.parent?.type === "atrule") selector = "@" + declaration.parent.name;
  }

  const atRules = [];
  for (let parent = declaration.parent; parent && parent.type !== "root"; parent = parent.parent) {
    if (parent.type === "atrule") atRules.unshift("@" + parent.name + (parent.params ? " " + parent.params : ""));
  }
  return { selector: selector.trim(), atRuleContext: atRules.join(" > ") };
}

const allFiles = await listCssFiles(SOURCE_ROOT);
const relativeFiles = allFiles.map(relativePath);
const entrySource = await readFile(ENTRY, "utf8");
const declaredOrder = [...entrySource.matchAll(/@import\s+url\(["']([^"']+)["']\)/g)]
  .map(match => path.posix.normalize(path.posix.join("src", match[1].replace(/^\.\//, ""))));
const orderedPaths = [
  ...declaredOrder,
  ...relativeFiles.filter(file => file !== "src/styles.css" && !declaredOrder.includes(file)).sort(),
  "src/styles.css"
];
const order = new Map(orderedPaths.map((file, index) => [file, index + 1]));
const declarations = [];
const rows = [];
const countByFile = new Map();

for (const absolutePath of allFiles) {
  const file = relativePath(absolutePath);
  const css = await readFile(absolutePath, "utf8");
  const root = postcss.parse(css, { from: file });
  root.walkDecls(declaration => {
    const context = declarationContext(declaration);
    const item = {
      file,
      line: declaration.source?.start?.line ?? "",
      selector: context.selector,
      atRuleContext: context.atRuleContext,
      property: declaration.prop,
      value: declaration.value,
      important: declaration.important,
      stylesheetOrder: order.get(file) ?? 999,
      sourceOffset: declaration.source?.start?.offset ?? 0
    };
    declarations.push(item);
    if (declaration.important) countByFile.set(file, (countByFile.get(file) ?? 0) + 1);
  });
}

const groups = new Map();
for (const declaration of declarations) {
  const key = [declaration.selector, declaration.atRuleContext, declaration.property].join("\u0000");
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(declaration);
}

for (const declaration of declarations.filter(item => item.important)) {
  const key = [declaration.selector, declaration.atRuleContext, declaration.property].join("\u0000");
  const peers = (groups.get(key) ?? []).filter(peer =>
    peer.file !== declaration.file || peer.line !== declaration.line || peer.sourceOffset !== declaration.sourceOffset
  );
  const sameValue = peers.filter(peer => peer.value === declaration.value);
  const differentValue = peers.filter(peer => peer.value !== declaration.value);
  const evidence = peers.map(peer =>
    peer.file + ":" + peer.line + " (" + peer.property + ": " + peer.value +
    (peer.important ? " !important" : "") + ", import-order " + peer.stylesheetOrder + ")"
  ).join(" | ");

  rows.push({
    file: declaration.file,
    line: declaration.line,
    selector: declaration.selector,
    at_rule_context: declaration.atRuleContext,
    declaration: declaration.property + ": " + declaration.value + " !important",
    stylesheet_order: declaration.stylesheetOrder,
    same_selector_property_context_count: peers.length + 1,
    same_value_peer_count: sameValue.length,
    different_value_peer_count: differentValue.length,
    conflict_evidence: evidence || "Nenhuma declaração idêntica em selector/propriedade/contexto foi encontrada pelo parser.",
    original_reason: "Não inferível da folha actual; exige histórico do autor ou issue de origem.",
    solution: "Não removida. Alterar apenas após verificar estilo computado, estados e breakpoints em browser.",
    verification_status: "PostCSS parseado; conflito estático classificado; causalidade visual pendente"
  });
}

rows.sort((a, b) => Number(a.stylesheet_order) - Number(b.stylesheet_order) ||
  a.file.localeCompare(b.file) || Number(a.line) - Number(b.line) || a.selector.localeCompare(b.selector));

const output = [
  fields.map(csvCell).join(","),
  ...rows.map((row, index) => [index + 1, ...fields.slice(1).map(field => row[field])].map(csvCell).join(","))
].join("\n") + "\n";

await writeFile(OUTPUT, output, "utf8");
const totals = {
  cssFiles: allFiles.length,
  importantDeclarations: rows.length,
  declarationsWithExactPeers: rows.filter(row => row.same_selector_property_context_count > 1).length,
  declarationsWithDifferentValuePeers: rows.filter(row => row.different_value_peer_count > 0).length,
  declarationsWithoutExactPeers: rows.filter(row => row.same_selector_property_context_count === 1).length,
  byFile: Object.fromEntries([...countByFile.entries()].sort(([a], [b]) => a.localeCompare(b))),
  stylesheetOrder: orderedPaths,
  inventory: "SPANTIAL_IMPORTANT_INVENTORY.csv",
  note: "A evidência de peers é estática e literal. Não estabelece sobreposição semântica de selectors nem substitui computed styles e teste visual."
};
console.log(JSON.stringify(totals, null, 2));
