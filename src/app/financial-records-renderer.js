import { WORKSPACE_PANELS } from "./workspace-panels.js";

const CORE_RECORDS = Object.freeze({
  "credit-assets": [
    { title: "Credit cards", collection: "creditCards", fields: [{ key: "name", label: "Card", type: "text" }, { key: "issuer", label: "Issuer", type: "text" }, { key: "limitCents", label: "Credit limit", type: "money" }, { key: "closingDay", label: "Closing day", type: "number" }, { key: "dueDay", label: "Due day", type: "number" }] },
    { title: "Assets & property", collection: "assets", fields: [{ key: "name", label: "Asset", type: "text" }, { key: "kind", label: "Type", type: "text" }, { key: "currentValueCents", label: "Current value", type: "money" }, { key: "acquiredAt", label: "Acquired", type: "date" }] }
  ],
  cashflow: [
    { title: "Ledger movements", collection: "profileLedger.transactions", fields: [{ key: "description", label: "Movement", type: "text" }, { key: "date", label: "Date", type: "date" }, { key: "type", label: "Type", type: "text" }, { key: "amountCents", label: "Amount", type: "money" }, { key: "status", label: "Status", type: "text" }] }
  ],
  commitments: [
    { title: "Payments & commitments", collection: "commitments", fields: [{ key: "name", label: "Payment", type: "text" }, { key: "dueDate", label: "Due date", type: "date" }, { key: "amountCents", label: "Amount", type: "money" }, { key: "status", label: "Status", type: "text" }] }
  ],
  routines: [
    { title: "Recurring rules", collection: "recurrenceRules", fields: [{ key: "name", label: "Rule", type: "text" }, { key: "frequency", label: "Frequency", type: "text" }, { key: "amountCents", label: "Amount", type: "money" }, { key: "active", label: "Active", type: "checkbox" }] },
    { title: "Subscriptions", collection: "financialWorkspace.subscriptions", fields: [{ key: "name", label: "Service", type: "text" }, { key: "provider", label: "Provider", type: "text" }, { key: "amountCents", label: "Amount", type: "money" }, { key: "renewalDate", label: "Renewal", type: "date" }] }
  ],
  calendar: [
    { title: "Upcoming commitments", collection: "commitments", fields: [{ key: "name", label: "Payment", type: "text" }, { key: "dueDate", label: "Due date", type: "date" }, { key: "amountCents", label: "Amount", type: "money" }, { key: "status", label: "Status", type: "text" }] },
    { title: "Expected income", collection: "incomeOccurrences", fields: [{ key: "description", label: "Income", type: "text" }, { key: "expectedDate", label: "Expected date", type: "date" }, { key: "amountCents", label: "Amount", type: "money" }, { key: "status", label: "Status", type: "text" }] }
  ],
  "goals-projects": [
    { title: "Savings goals", collection: "goals", fields: [{ key: "name", label: "Goal", type: "text" }, { key: "targetCents", label: "Target", type: "money" }, { key: "targetDate", label: "Deadline", type: "date" }, { key: "status", label: "Status", type: "text" }] },
    { title: "Projects", collection: "projects", fields: [{ key: "name", label: "Project", type: "text" }, { key: "budgetCents", label: "Budget", type: "money" }, { key: "status", label: "Status", type: "text" }] }
  ],
  "income-work": [
    { title: "Income sources", collection: "incomeSources", fields: [{ key: "name", label: "Source", type: "text" }, { key: "kind", label: "Type", type: "text" }, { key: "frequency", label: "Frequency", type: "text" }, { key: "expectedAmountCents", label: "Expected amount", type: "money" }] }
  ],
  "occasional-income": [
    { title: "Expected income", collection: "incomeOccurrences", fields: [{ key: "description", label: "Income", type: "text" }, { key: "expectedDate", label: "Expected date", type: "date" }, { key: "amountCents", label: "Amount", type: "money" }, { key: "status", label: "Status", type: "text" }] }
  ],
  "financial-protection": [
    { title: "Protection plans", collection: "protectionPlans", fields: [{ key: "name", label: "Plan", type: "text" }, { key: "targetCents", label: "Target", type: "money" }, { key: "status", label: "Status", type: "text" }] }
  ],
  shopping: [
    { title: "Shopping lists", collection: "shoppingLists", fields: [{ key: "name", label: "List", type: "text" }, { key: "createdAt", label: "Created", type: "date" }, { key: "status", label: "Status", type: "text" }] }
  ],
  budget: [
    { title: "Budgets", collection: "budgets", fields: [{ key: "name", label: "Budget", type: "text" }, { key: "categoryId", label: "Category", type: "text" }, { key: "limitCents", label: "Limit", type: "money" }, { key: "month", label: "Month", type: "month" }] },
    { title: "Envelopes", collection: "financialWorkspace.envelopes", fields: [{ key: "name", label: "Envelope", type: "text" }, { key: "allocatedCents", label: "Allocated", type: "money" }, { key: "spentCents", label: "Spent", type: "money" }, { key: "month", label: "Month", type: "month" }] }
  ],
  intelligence: [
    { title: "Saved scenarios", collection: "financialWorkspace.scenarios", fields: [{ key: "name", label: "Scenario", type: "text" }, { key: "incomePercent", label: "Income change (%)", type: "number" }, { key: "expensePercent", label: "Expense change (%)", type: "number" }, { key: "horizonMonths", label: "Horizon (months)", type: "number" }] }
  ]
});

const TITLE_KEYS = [
  "name", "title", "description", "productName", "service", "company",
  "client", "provider", "item", "goalName", "categoryName", "source",
  "creditor", "decision", "caseName", "expenseName", "label", "month", "period"
];

function collectionItems(state, collection, profileLedger) {
  const path = String(collection || "").split(".");
  let value = path[0] === "profileLedger" ? profileLedger : state;
  for (const segment of path[0] === "profileLedger" ? path.slice(1) : path) value = value?.[segment];
  if (path.length === 1 && path[0] !== "profileLedger") value = state?.[path[0]] ?? state?.financialWorkspace?.[path[0]];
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
  const controls = panel.core
    ? ""
    : id
      ? '<div class="hub-record-actions"><button type="button" data-workspace-edit="' + context.esc(collection) + '" data-record-id="' + context.esc(id) + '">Edit</button><button type="button" class="is-danger" data-workspace-delete="' + context.esc(collection) + '" data-record-id="' + context.esc(id) + '">Delete</button></div>'
      : '<small class="hub-record-legacy-note">Imported record · editing unavailable until reconciled</small>';
  return '<article class="hub-record-item"><div class="hub-record-item-copy"><strong>' + title + '</strong><div>' + details + '</div></div>' + controls + '</article>';
}

export function renderFinancialRecords(moduleId, context) {
  const panels = [...(CORE_RECORDS[moduleId] || []), ...(WORKSPACE_PANELS[moduleId] || [])];
  const populated = panels.map(panel => ({
    panel,
    records: collectionItems(context.state, panel.collection, context.profileLedger)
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
    const isWorkspacePanel = (WORKSPACE_PANELS[moduleId] || []).includes(panel);
    const collection = "workspace." + String(panel.collection || "").replace(/^workspace\./, "");
    const addAction = isWorkspacePanel ? '<button type="button" data-workspace-add="' + context.esc(collection) + '">＋ Add</button>' : "";
    return '<section class="hub-content-panel hub-record-group">' +
      '<header><div><p class="bank-eyebrow">RECORDED DATA</p><h3>' + context.esc(panel.title) + '</h3><p>' + context.esc(panel.description || "") + '</p></div>' +
      addAction + '</header>' +
      '<div class="hub-record-list">' + records.map(record => recordRow(record, { ...panel, core: !isWorkspacePanel }, renderContext)).join("") + '</div></section>';
  }).join("");
  const empty = '<section class="hub-content-panel"><div class="hub-empty"><strong>No records in ' + context.esc(title) + ' yet</strong><span>Records appear here as you add them. Use New record to choose the relevant financial entry.</span><button type="button" data-open-record-picker="' + context.esc(moduleId) + '">＋ Create your first record</button></div></section>';
  return '<section class="hub-record-register" data-record-register="' + context.esc(moduleId) + '">' +
    '<header class="hub-record-register-heading"><div><p class="bank-eyebrow">' + context.esc(title.toUpperCase()) + ' / RECORDS</p><h2>' + context.esc(title) + '</h2><p>One organised register of saved information. Empty tools and unused categories stay out of the way.</p></div>' +
    '<div class="hub-record-register-actions"><span>' + recordCount + (recordCount === 1 ? ' record' : ' records') + '</span><button type="button" data-open-record-picker="' + context.esc(moduleId) + '">＋ New record</button></div></header>' +
    (sections || empty) + '</section>';
}
