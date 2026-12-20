import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const baselineImportantCount = 1574;
const stylesheetFiles = ["src/styles.css"];
async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(target);
    else if (entry.isFile() && entry.name.endsWith(".css")) stylesheetFiles.push(target);
  }
}
await collect("src/styles");
const uniqueFiles = [...new Set(stylesheetFiles)];
const stylesheets = await Promise.all(uniqueFiles.map(async file => ({ file, content: await readFile(file, "utf8") })));
const allCss = stylesheets.map(item => item.content).join("\n");
const importantCount = (allCss.match(/!important\b/g) || []).length;
const legacyNavigationSelectors = [".module-drawer", ".module-nav", ".sidebar", ".side-nav"];
const legacyMatches = legacyNavigationSelectors.filter(selector => allCss.includes(selector));
const rootTokenBlocks = (allCss.match(/:root\b/g) || []).length;

let failed = false;
if (importantCount > baselineImportantCount) {
  console.error(`CSS guardrail: ${importantCount} !important declarations exceed the audited baseline of ${baselineImportantCount}.`);
  failed = true;
}
if (importantCount !== baselineImportantCount) {
  console.error(`CSS inventory changed: expected ${baselineImportantCount} declarations, found ${importantCount}; review the occurrence ledger.`);
  failed = true;
}
if (rootTokenBlocks !== 1) {
  console.error(`CSS guardrail: expected one :root token block across ${uniqueFiles.length} CSS files, found ${rootTokenBlocks}.`);
  failed = true;
}
if (legacyMatches.length) {
  console.error("CSS guardrail: legacy navigation selectors returned: " + legacyMatches.join(", "));
  failed = true;
}
if (failed) process.exitCode = 1;
else console.log(`CSS guardrails passed across ${uniqueFiles.length} CSS files: ${importantCount} !important declarations; one token root; no known legacy navigation selectors.`);
