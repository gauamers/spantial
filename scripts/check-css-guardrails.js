import { readFile } from "node:fs/promises";

const stylesheetPath = "src/styles.css";
const baselineImportantCount = 1574;
const stylesheet = await readFile(stylesheetPath, "utf8");
const importantCount = (stylesheet.match(/!important\\b/g) || []).length;
const legacyNavigationSelectors = [
  ".module-drawer",
  ".module-nav",
  ".sidebar",
  ".side-nav"
];
const legacyMatches = legacyNavigationSelectors.filter(selector => stylesheet.includes(selector));
const rootTokenBlocks = (stylesheet.match(/:root\\b/g) || []).length;

let failed = false;
if (importantCount > baselineImportantCount) {
  console.error(`CSS guardrail: ${importantCount} !important declarations exceed the audited baseline of ${baselineImportantCount}.`);
  failed = true;
}
if (rootTokenBlocks !== 1) {
  console.error(`CSS guardrail: expected one :root token block, found ${rootTokenBlocks}.`);
  failed = true;
}
if (legacyMatches.length) {
  console.error("CSS guardrail: legacy navigation selectors returned: " + legacyMatches.join(", "));
  failed = true;
}
if (failed) process.exitCode = 1;
else console.log(`CSS guardrails passed: ${importantCount}/${baselineImportantCount} !important declarations; one token root; no known legacy navigation selectors.`);
