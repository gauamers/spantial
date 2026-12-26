import { readFile, writeFile } from "node:fs/promises";
import { MODULES } from "../src/app/module-registry.js";
import { WORKSPACE_PANELS } from "../src/app/workspace-panels.js";
import { validateFieldDefinitions } from "../src/app/forms/field-contracts.js";
import { resolveFieldControl } from "../src/app/forms/field-catalogs.js";

const moduleById = new Map(MODULES.map(module => [module.id, module]));
const rows = [];
const fieldTypes = new Map();
const componentForField = {
  text: "input[type=text]",
  textarea: "textarea",
  money: "input[type=number] (normalised to integer cents)",
  number: "input[type=number]",
  quantity: "custom-select-field (bounded numeric options)",
  date: "custom-date-field",
  month: "custom-month-field",
  time: "input[type=time]",
  select: "custom-select-field",
  checkbox: "input[type=checkbox]",
  category: "category-select",
  email: "input[type=email]",
  tel: "input[type=tel]",
  url: "input[type=url]"
};
const baseAreaComponents = [
  "renderFinancialRecords",
  ".hub-record-register",
  ".hub-record-group",
  ".hub-record-item",
  ".record-picker-option",
  "openWorkspaceForm",
  ".workspace-form-grid",
  ".workspace-field"
];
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
    const findingsStart = invalidFieldDefinitions.length;
    const collection = panel.collection ?? "";
    const base = `${moduleId}::${collection || "unmapped"}::${slug(panel.title)}`;
    const occurrence = (occurrences.get(base) ?? 0) + 1;
    occurrences.set(base, occurrence);
    const id = occurrence === 1 ? base : `${base}::${occurrence}`;
    if (!collection) missingCollections.push(id);
    const seenFieldKeys = new Set();
    const sourceFields = Array.isArray(panel.fields) ? panel.fields : [];
    const hasUnit = sourceFields.some(field => field?.key === "unit");
    const parentOptions = [];
    if (panel.fields != null && !Array.isArray(panel.fields)) {
      invalidFieldDefinitions.push({ areaId: id, issue: "fields-not-array" });
    }
    try {
      validateFieldDefinitions(sourceFields);
    } catch (error) {
      invalidFieldDefinitions.push({ areaId: id, issue: "shared-form-contract", message: error.message });
    }
    const fields = sourceFields.map((rawField, fieldIndex) => {
      const raw = rawField && typeof rawField === "object" && !Array.isArray(rawField) ? rawField : {};
      const field = resolveFieldControl(raw, { hasUnit, parentOptions });
      if (raw !== rawField) {
        invalidFieldDefinitions.push({ areaId: id, fieldIndex, issue: "field-definition-not-object" });
      }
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
      if (["select", "quantity"].includes(type) && !options.length) {
        invalidFieldDefinitions.push({ areaId: id, fieldIndex, fieldKey: field.key ?? null, issue: "select-without-options" });
      }
      if (options.length) {
        const values = new Set();
        options.forEach((option, optionIndex) => {
          const value = Array.isArray(option) ? option[0] : null;
          const label = Array.isArray(option) ? option[1] : null;
          if (!Array.isArray(option) || option.length < 2 ||
              value == null || String(value).trim() === "" ||
              label == null || String(label).trim() === "") {
            invalidFieldDefinitions.push({ areaId: id, fieldIndex, optionIndex, fieldKey: field.key ?? null, issue: "invalid-option" });
          }
          if (value != null && values.has(String(value))) {
            invalidFieldDefinitions.push({ areaId: id, fieldIndex, optionIndex, fieldKey: field.key ?? null, issue: "duplicate-option-value" });
          }
          if (value != null) values.add(String(value));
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
    const areaFindings = invalidFieldDefinitions.slice(findingsStart)
      .filter(issue => issue.areaId === id);
    const componentSet = new Set(baseAreaComponents);
    if (fields.length) {
      componentSet.add("createWorkspaceFormController");
      componentSet.add("validateFieldDefinitions");
      componentSet.add("normalizeFormData");
      componentSet.add(".workspace-form-grid");
      componentSet.add(".workspace-field");
    }
    for (const field of fields) {
      if (["product", "productName", "source", "sourceName"].includes(field.key)) {
        componentSet.add("catalog-backed selector (when catalogue is populated)");
        componentSet.add("enhanceSelectInputs (when catalogue is populated)");
      }
      if (componentForField[field.type]) componentSet.add(componentForField[field.type]);
      if (["select", "quantity", "category"].includes(field.type)) componentSet.add("enhanceSelectInputs");
      if (field.type === "date") componentSet.add("enhanceDateInputs");
      if (field.type === "month") componentSet.add("enhanceMonthInputs");
    }
    const nativeControlTypes = new Set(["select", "quantity", "category", "date", "month"]);
    const usesNativeControls = fields.some(field => nativeControlTypes.has(field.type) || ["product", "productName", "source", "sourceName"].includes(field.key));
    const dependencies = [
      { layer: "banking-centre-presentation", file: "src/app/banking-hub-renderer.js", role: "feature-centre views and specialist tools" },
      { layer: "record-register", file: "src/app/financial-records-renderer.js", role: "saved-record register and contextual creation" },
      { layer: "workspace-view", file: "src/app/workspace-ui.js", role: "record-type registry and form collection accessors" },
      { layer: "state", file: "src/app.js", role: "application composition and current state" },
      { layer: "form-controller", file: "src/app/forms/workspace-form-controller.js", role: "create/edit/delete/cancel and audit trail" },
      { layer: "validation", file: "src/app/forms/field-contracts.js", role: "schema validation and value normalisation" },
      { layer: "persistence", file: "src/infrastructure/storage.js", role: "canonical local persistence adapter" }
    ];
    if (usesNativeControls) {
      dependencies.push({
        layer: "native-controls",
        file: "src/app/forms/native-controls.js",
        role: "custom select/date/month controls"
      });
    }
    const hasFormIssues = areaFindings.length > 0;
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
      persistence: {
        statePath: collection ? `financialWorkspace.${collection}` : null,
        mode: "shared form controller + canonical save adapter",
        auditTrail: "appendAudit is called for generic create/update/delete operations"
      },
      components: [...componentSet],
      fieldComponents: [...new Set(fields.map(field => componentForField[field.type] ?? "unmapped-field-type"))],
      form: { exists: fields.length > 0, fieldCount: fields.length, fields },
      dependencies,
      auditStatus: hasFormIssues ? "schema-invalid" : "schema-valid-structural-only",
      findings: areaFindings,
      corrections: [],
      tests: [
        {
          name: "validateFieldDefinitions",
          status: hasFormIssues ? "failed" : "passed",
          evidence: "Executed during npm run audit:areas for this composed panel schema."
        },
        {
          name: "operational-area-audit.spec.js",
          status: "scheduled-in-ci",
          evidence: "Playwright opens and closes the composed form and checks field count, labels, controls and unique IDs; it does not certify CRUD/persistence."
        }
      ]
    });
  }
}
for (const module of MODULES) {
  if (!Object.hasOwn(WORKSPACE_PANELS, module.id)) missingModules.push(module.id);
}
const sharedCollections = [...collectionOwners.entries()]
  .filter(([, owners]) => owners.length > 1)
  .map(([key, areaIds]) => ({ key, areaIds }));
const rendererSource = await readFile(new URL("../src/app/banking-hub-renderer.js", import.meta.url), "utf8");
const recordsSource = await readFile(new URL("../src/app/financial-records-renderer.js", import.meta.url), "utf8");
const sharedContracts = [
  "src/app/financial-records-renderer.js",
  "src/app/workspace-panels.js",
  "src/app/workspace-ui.js",
  "src/app/forms/workspace-form-controller.js",
  "src/app/forms/field-contracts.js",
  "src/infrastructure/storage.js",
  "src/application/commands/financial-commands.js"
];
const modules = MODULES.map(module => {
  const areas = rows.filter(row => row.moduleId === module.id);
  const types = new Map();
  for (const area of areas) {
    for (const field of area.form.fields) types.set(field.type, (types.get(field.type) ?? 0) + 1);
  }
  const explicitRenderer =
    rendererSource.includes('moduleId === "' + module.id + '"') ||
    rendererSource.includes('moduleId === "' + module.id + '"') ||
    recordsSource.includes('"' + module.id + '":');
  return {
    id: module.id,
    name: module.label,
    operationalAreaCount: areas.length,
    formCount: areas.filter(area => area.form.exists).length,
    fieldCount: areas.reduce((sum, area) => sum + area.form.fieldCount, 0),
    fieldTypes: Object.fromEntries([...types.entries()].sort(([a], [b]) => a.localeCompare(b))),
    collections: [...new Set(areas.map(area => area.collection).filter(Boolean))],
    sourceFactories: [...new Set(areas.map(area => area.sourceFile))],
    rendererMode: module.id === "overview" ? "banking-home-dashboard" : explicitRenderer ? "banking-centre-or-record-register" : "contextual-record-register",
    sharedContracts,
    stateAndPersistence: "Shared canonical financial state; persistence through src/infrastructure/storage.js.",
    errorAndValidation: "Shared field contract + form controller; domain/application commands retain operation-specific invariants.",
    responsivenessAndAccessibility: "Shared responsive stylesheet and dialog semantics; not independently certified per module.",
    testCoverage: "Included in the exhaustive operational-area form smoke test; completion depends on Playwright artifact.",
    auditStatus: "structural-inventory-only"
  };
});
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
  modules,
  areas: rows
};
const inventoryPath = new URL("../SPANTIAL_OPERATIONAL_AREAS.json", import.meta.url);
await writeFile(inventoryPath, JSON.stringify(summary, null, 2) + String.fromCharCode(10), "utf8");
console.log(JSON.stringify({
  generatedAt: summary.generatedAt,
  registryModules: summary.registryModules,
  modulesWithPanels: summary.modulesWithPanels,
  operationalAreas: summary.operationalAreas,
  areasWithForms: summary.areasWithForms,
  fields: summary.fields,
  fieldTypes: summary.fieldTypes,
  invalidFieldDefinitions: summary.invalidFieldDefinitions.length,
  areasWithoutCollection: summary.areasWithoutCollection.length,
  unknownModules: summary.unknownModules.length,
  missingModules: summary.missingModules.length,
  sharedCollections: summary.sharedCollections.length,
  inventoryPath: "SPANTIAL_OPERATIONAL_AREAS.json",
  moduleAudit: modules
}, null, 2));
if (unknownModules.length || missingModules.length || missingCollections.length || invalidFieldDefinitions.length) process.exitCode = 1;
