import { MODULES } from "../src/app/module-registry.js";
import { WORKSPACE_PANELS } from "../src/app/workspace-panels.js";

const moduleIds = new Set(MODULES.map(module => module.id));
const rows = [];
const unknownModules = [];
const duplicateIds = [];
const seen = new Set();
for (const [moduleId, panels] of Object.entries(WORKSPACE_PANELS)) {
  if (!moduleIds.has(moduleId)) unknownModules.push(moduleId);
  for (const panel of panels) {
    const collection = panel.collection ?? "";
    const id = `${moduleId}::workspace.${collection}`;
    if (seen.has(id)) duplicateIds.push(id);
    seen.add(id);
    const fields = (panel.fields ?? []).map(field => ({
      key: field.key,
      label: field.label,
      type: field.type ?? "text",
      required: Boolean(field.required),
      optionCount: Array.isArray(field.options) ? field.options.length : 0
    }));
    rows.push({
      id,
      name: panel.title,
      moduleId,
      sourceFile: "src/app/workspace-panels.js",
      composition: "WORKSPACE_PANELS (BASE + ADDITIONAL + DEEPER_LIFE + EXTENDED spreads)",
      collection: collection ? `workspace.${collection}` : null,
      components: [...new Set(fields.map(field => field.type))],
      form: { exists: fields.length > 0, fieldCount: fields.length, fields },
      dependencies: [...new Set([collection, ...fields.filter(field => field.optionCount).map(field => `options:${field.key}`) ].filter(Boolean))],
      auditStatus: "inventory-only",
      findings: [],
      corrections: [],
      tests: []
    });
  }
}
const missingModules = MODULES.filter(module => !Object.hasOwn(WORKSPACE_PANELS, module.id)).map(module => module.id);
const summary = {
  generatedAt: new Date().toISOString(),
  registryModules: MODULES.length,
  modulesWithPanels: Object.keys(WORKSPACE_PANELS).length,
  operationalAreas: rows.length,
  areasWithForms: rows.filter(row => row.form.exists).length,
  fields: rows.reduce((sum, row) => sum + row.form.fieldCount, 0),
  unknownModules,
  missingModules,
  duplicateIds,
  areas: rows
};
console.log(JSON.stringify(summary, null, 2));
if (unknownModules.length || missingModules.length || duplicateIds.length) process.exitCode = 1;
