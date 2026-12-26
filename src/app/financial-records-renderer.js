import { WORKSPACE_PANELS } from "./workspace-panels.js";

const TITLE_KEYS = [
  "name", "title", "description", "productName", "service", "company",
  "client", "provider", "item", "goalName", "categoryName", "source",
  "creditor", "decision", "caseName", "expenseName", "label", "month", "period"
];

function collectionItems(state, collection) {
  const key = String(collection || "").replace(/^workspace\./, "");
  const value = state?.[key] ?? state?.financialWorkspace?.[key];
  return Array.isArray(value) ? value : [];
}

function displayValue(field, value, context) {
  if (value === null || value === undefined || value === "") return "";
  if (field?.type === "money" || /Cents$/.test(field?.key || "")) return context.money(Number(value) || 0);
  if (field?.type === "checkbox" || typeof value === "boolean") return value ? "Yes" : "No";
  if (field?.type === "date") return context.dateLabel(value);
  if (field?.type === "month") return String(value);
  if (field?.type === "select" && Array.isArray(field.options)) {
    const option = field.options.find(item => String(item[0]) === String(value));
    if (option) return option[1];
  }
  return String(value);
}

function recordTitle(record, fields, context) {
  for (const key of TITLE_KEYS) {
    const field = fields.find(item => item.key === key);
    if (field && record[field.key] !== undefined && record[field.key] !== "") {
      return context.esc(displayValue(field, record[field.key], context));
    }
  }
  const first = fields.find(field => record[field.key] !== undefined && record[field.key] !== "");
  return first ? context.esc(displayValue(first, record[first.key], context)) : "Untitled record";
}

function recordDetails(record, fields, context, title) {
  const titleField = fields.find(field => {
    const value = record[field.key];
    return value !== undefined && value !== "" && context.esc(displayValue(field, value, context)) === title;
  });
  return fields
    .filter(field => field !== titleField && record[field.key] !== undefined && record[field.key] !== "")
    .slice(0, 3)
    .map(field => '<span><b>' + context.esc(field.label) + ':</b> ' + context.esc(displayValue(field, record[field.key], context)) + '</span>')
    .join("");
}

function recordRow(record, panel, context) {
  const title = recordTitle(record, panel.fields || [], context);
  const details = recordDetails(record, panel.fields || [], context, title);
  const collection = "workspace." + String(panel.collection || "").replace(/^workspace\./, "");
  const id = record.id;
  const controls = id
    ? '<div class="hub-record-actions"><button type="button" data-workspace-edit="' + context.esc(collection) + '" data-record-id="' + context.esc(id) + '">Edit</button><button type="button" class="is-danger" data-workspace-delete="' + context.esc(collection) + '" data-record-id="' + context.esc(id) + '">Delete</button></div>'
    : '<small class="hub-record-legacy-note">Imported record · editing unavailable until reconciled</small>';
  return '<article class="hub-record-item"><div class="hub-record-item-copy"><strong>' + title + '</strong><div>' + details + '</div></div>' + controls + '</article>';
}

export function renderFinancialRecords(moduleId, context) {
  const panels = WORKSPACE_PANELS[moduleId] || [];
  const populated = panels.map(panel => ({
    panel,
    records: collectionItems(context.state, panel.collection)
  })).filter(item => item.records.length > 0);
  const recordCount = populated.reduce((sum, item) => sum + item.records.length, 0);
  const title = context.title || "Financial";
  const dateLabel = value => {
    if (!value || !/^\\d{4}-\\d{2}-\\d{2}$/.test(String(value))) return String(value || "");
    const date = new Date(value + "T12:00:00");
    return Number.isNaN(date.getTime())
      ? String(value)
      : date.toLocaleDateString(context.getInterfaceLanguage(), { day: "2-digit", month: "short", year: "numeric" });
  };
  const renderContext = { ...context, dateLabel };
  const sections = populated.map(({ panel, records }) => {
    const collection = "workspace." + String(panel.collection || "").replace(/^workspace\./, "");
    return '<section class="hub-content-panel hub-record-group">' +
      '<header><div><p class="bank-eyebrow">RECORDED DATA</p><h3>' + context.esc(panel.title) + '</h3><p>' + context.esc(panel.description || "") + '</p></div>' +
      '<button type="button" data-workspace-add="' + context.esc(collection) + '">＋ Add</button></header>' +
      '<div class="hub-record-list">' + records.map(record => recordRow(record, panel, renderContext)).join("") + '</div></section>';
  }).join("");
  const empty = '<section class="hub-content-panel"><div class="hub-empty"><strong>No records in ' + context.esc(title) + ' yet</strong><span>Records appear here as you add them. Use New record to choose the relevant financial entry.</span><button type="button" data-open-record-picker="' + context.esc(moduleId) + '">＋ Create your first record</button></div></section>';
  return '<section class="hub-record-register" data-record-register="' + context.esc(moduleId) + '">' +
    '<header class="hub-record-register-heading"><div><p class="bank-eyebrow">' + context.esc(title.toUpperCase()) + ' / RECORDS</p><h2>' + context.esc(title) + '</h2><p>One organised register of saved information. Empty tools and unused categories stay out of the way.</p></div>' +
    '<div class="hub-record-register-actions"><span>' + recordCount + (recordCount === 1 ? ' record' : ' records') + '</span><button type="button" data-open-record-picker="' + context.esc(moduleId) + '">＋ New record</button></div></header>' +
    (sections || empty) + '</section>';
}
