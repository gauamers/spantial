import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import postcss from "postcss";

const ROOT = process.cwd();
const SOURCE_ROOT = path.join(ROOT, "src");
const OUTPUT = path.join(ROOT, "SPANTIAL_IMPORTANT_INVENTORY.csv");
const fields = [
  "occurrence", "file", "line", "selector", "at_rule_context",
  "declaration", "original_reason", "conflict", "solution", "verification_status"
];

async function listCssFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listCssFiles(target));
    else if (entry.isFile() && entry.name.endsWith(".css")) files.push(target);
  }
  return files.sort();
}

function csvCell(value) {
  const text = String(value ?? "");
  return '"' + text.replaceAll('"', '""') + '"';
}

const files = await listCssFiles(SOURCE_ROOT);
const rows = [];
const countByFile = new Map();

for (const absolutePath of files) {
  const relativePath = path.relative(ROOT, absolutePath).split(path.sep).join("/");
  const css = await readFile(absolutePath, "utf8");
  const root = postcss.parse(css, { from: relativePath });

  root.walkDecls(declaration => {
    if (!declaration.important) return;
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

    rows.push({
      file: relativePath,
      line: declaration.source?.start?.line ?? "",
      selector: selector.trim(),
      at_rule_context: atRules.join(" > "),
      declaration: declaration.prop + ": " + declaration.value + " !important",
      original_reason: "Não comprovado; exige análise do histórico e da cascata efectiva.",
      conflict: "Não reproduzido; verificar especificidade, ordem, origem e estilo computado.",
      solution: "Pendente de decisão individual; não remover mecanicamente.",
      verification_status: "Inventariado, não auditado"
    });
    countByFile.set(relativePath, (countByFile.get(relativePath) ?? 0) + 1);
  });
}

rows.sort((a, b) => a.file.localeCompare(b.file) || Number(a.line) - Number(b.line) ||
  a.selector.localeCompare(b.selector) || a.declaration.localeCompare(b.declaration));

const output = [
  fields.map(csvCell).join(","),
  ...rows.map((row, index) => [index + 1, ...fields.slice(1).map(field => row[field])].map(csvCell).join(","))
].join("\n") + "\n";

await writeFile(OUTPUT, output, "utf8");
console.log(JSON.stringify({
  cssFiles: files.length,
  importantDeclarations: rows.length,
  byFile: Object.fromEntries([...countByFile.entries()].sort(([a], [b]) => a.localeCompare(b))),
  inventory: "SPANTIAL_IMPORTANT_INVENTORY.csv",
  note: "O registo identifica localização e contexto; motivação, conflito e solução continuam pendentes até validação causal individual."
}, null, 2));
