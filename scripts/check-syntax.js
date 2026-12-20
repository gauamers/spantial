import { readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const roots = ["src", "tests", "e2e", "scripts"];
const files = [];

async function collect(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(target);
    else if (entry.isFile() && entry.name.endsWith(".js")) files.push(target);
  }
}

for (const root of roots) await collect(root);
files.sort();

if (!files.length) {
  console.error("Nenhum ficheiro JavaScript encontrado para validar.");
  process.exitCode = 1;
} else {
  let failures = 0;
  for (const file of files) {
    const result = spawnSync(process.execPath, ["--check", file], { stdio: "inherit" });
    if (result.status !== 0) failures += 1;
  }
  if (failures) {
    console.error(`\nValidação sintáctica falhou em ${failures} de ${files.length} ficheiros.`);
    process.exitCode = 1;
  } else {
    console.log(`Sintaxe validada: ${files.length} ficheiros JavaScript em src/, tests/ e e2e/.`);
  }
}
