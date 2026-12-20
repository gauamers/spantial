import { MODULES } from "../src/app/module-registry.js";
import { WORKSPACE_PANELS } from "../src/app/workspace-panels.js";

const moduleById = new Map(MODULES.map(module => [module.id, module]));
const rows = [];
const fieldTypes = new Map();
const invalidFieldDefinitions = [];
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
    const seenFieldKeys = new Set();
    const fields = (panel.fields ?? []).map((field, fieldIndex) => {
      const type = field.type ?? "text";
      fieldTypes.set(type, (fieldTypes.get(type) ?? 0) + 1);
      if (typeof field.key !== "string" || !field.key.trim()) {
        invalidFieldDefinitions.push({ areaId: id, fieldIndex, issue: "missing-field-key" });
      } else if (seenFieldKeys.has(field.key)) {
        invalidFieldDefinitions.push({ areaId: id, fieldIndex, fieldKey: field.key, issue: "duplicate-field-key" });
      } else seenFieldKeys.add(field.key);
      if (typeof field.label !== "string" || !field.label.trim()) {
        invalidFieldDefinitions.push({ areaId: id, fieldIndex, fieldKey: field.key ?? null, issue: "missing-field-label" });
      }
      if (field.required != null && typeof field.required !== "boolean") {
        invalidFieldDefinitions.push({ areaId: id, fieldIndex, fieldKey: field.key ?? null, issue: "required-is-not-boolean" });
      }
      const options = Array.isArray(field.options) ? field.options : [];
      if (type === "select" && !options.length) {
        invalidFieldDefinitions.push({ areaId: id, fieldIndex, fieldKey: field.key ?? null, issue: "select-without-options" });
      }
      if (options.length) {
        const values = new Set();
        options.forEach(([value, label], optionIndex) => {
          if (value == null || String(value).trim() === "" || label == null || String(label).trim() === "") {
            invalidFieldDefinitions.push({ areaId: id, fieldIndex, optionIndex, fieldKey: field.key ?? null, issue: "invalid-option" });
          }
          if (values.has(String(value))) {
            invalidFieldDefinitions.push({ areaId: id, fieldIndex, optionIndex, fieldKey: field.key ?? null, issue: "duplicate-option-value" });
          }
          values.add(String(value));
        });
      }
      return {
        key: field.key,
        label: field.label,
        type,
        required: Boolean(field.required),
        options
      };
    });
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
      sourceFile: panel.sourceFile ?? "unknown (provenance not attached)",
      compositionSources: [panel.sourceFile ?? "unknown", "src/app/workspace-panels.js"],
      provenanceNote: panel.sourceFile ? "Origem preservada pelo factory que declarou a área; o ficheiro de composição final é adicional." : "Origem individual não identificada; requer investigação manual.",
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
  fieldTypes: Object.fromEntries([...fieldTypes.entries()].sort(([a], [b]) => a.localeCompare(b))),
  invalidFieldDefinitions,
  areasWithoutCollection: missingCollections,
  unknownModules,
  missingModules,
  sharedCollections,
  areas: rows
};
console.log(JSON.stringify(summary, null, 2));
if (unknownModules.length || missingModules.length || missingCollections.length || invalidFieldDefinitions.length) process.exitCode = 1;
