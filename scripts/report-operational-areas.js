import { MODULES } from "../src/app/module-registry.js";
import { WORKSPACE_PANELS } from "../src/app/workspace-panels.js";

const moduleById = new Map(MODULES.map(module => [module.id, module]));
const rows = [];
const unknownModules = [];
const missingModules = [];
const missingCollections = [];
const occurrences = new Map();
const collectionOwners = new Map();
const slug = value => String(value ?? "area").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "area";

for (const [moduleId, panels] of Object.entries(WORKSPACE_PANELS)) {
  if (!moduleById.has(moduleId)) unknownModules.push(moduleId);
  for (const [panelIndex, panel] of panels.entries()) {
    const collection = panel.collection ?? "";
    const base = `${moduleId}::${collection || "unmapped"}::${slug(panel.title)}`;
    const occurrence = (occurrences.get(base) ?? 0) + 1;
    occurrences.set(base, occurrence);
    const id = occurrence === 1 ? base : `${base}::${occurrence}`;
    if (!collection) missingCollections.push(id);
    const fields = (panel.fields ?? []).map(field => ({
      key: field.key,
      label: field.label,
      type: field.type ?? "text",
      required: Boolean(field.required),
      options: Array.isArray(field.options) ? field.options : []
    }));
    const collectionKey = `${moduleId}::${collection}`;
    const owners = collectionOwners.get(collectionKey) ?? [];
    owners.push(id);
    collectionOwners.set(collectionKey, owners);
    rows.push({
      id,
      name: panel.title,
      moduleId,
      moduleName: moduleById.get(moduleId)?.label ?? "Módulo desconhecido",
      panelIndex,
      sourceFile: "src/app/workspace-panels.js (ponto de composição final)",
      compositionSources: [
        "src/app/workspace-panels.js",
        "src/app/expanded-workspace-panels.js",
        "src/app/extended-workspace-panels.js"
      ],
      provenanceNote: "A origem individual não é preservada como metadado no objecto final; os ficheiros acima são os pontos de declaração/composição conhecidos.",
      collection: collection ? `workspace.${collection}` : null,
      components: [...new Set(fields.map(field => field.type))],
      form: { exists: fields.length > 0, fieldCount: fields.length, fields },
      dependencies: [...new Set([collection, ...fields.filter(field => field.options.length).map(field => `options:${field.key}`) ].filter(Boolean))],
      auditStatus: "inventory-only",
      findings: [],
      corrections: [],
      tests: []
    });
  }
}
for (const module of MODULES) {
  if (!Object.hasOwn(WORKSPACE_PANELS, module.id)) missingModules.push(module.id);
}
const sharedCollections = [...collectionOwners.entries()]
  .filter(([, owners]) => owners.length > 1)
  .map(([key, areaIds]) => ({ key, areaIds }));
const summary = {
  generatedAt: new Date().toISOString(),
  registryModules: MODULES.length,
  modulesWithPanels: Object.keys(WORKSPACE_PANELS).length,
  operationalAreas: rows.length,
  areasWithForms: rows.filter(row => row.form.exists).length,
  fields: rows.reduce((sum, row) => sum + row.form.fieldCount, 0),
  areasWithoutCollection: missingCollections,
  unknownModules,
  missingModules,
  sharedCollections,
  areas: rows
};
console.log(JSON.stringify(summary, null, 2));
if (unknownModules.length || missingModules.length || missingCollections.length) process.exitCode = 1;
