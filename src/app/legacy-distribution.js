import { getModuleContent, LEGACY_HEADINGS_BY_MODULE } from "./module-content-map.js";

const DATA_BY_MODULE = {
  overview:[["transactions","commitments","incomeOccurrences","annualObligations","utilityBills"],["transactions","budgets","categories"],["incomeSources","incomeOccurrences","commitments","subscriptions","routines","creditCards","utilityBills"],["transactions","marketHistory","monthClosures"]],
  intelligence:[["scenarios","budgetScenarioAssumptions","monthClosures"],["scenarios","alertRules","preferences"],["reserveTargets","incomeProfiles","commitments"],["transactions","priceHistory","priceCorrections","budgetModes"],["customReminders","scenarios","reviewLogs"],["reviewLogs","sourceMetadata","legacySource"]],
  cashflow:[["transactions"],["categories","expenseMeta","sharedExpenses"],["transactions","auditLog","reviewLogs"],["transactions"]],
  "occasional-income":[["pendingReceipts","incomeOccurrences"],["pendingReceipts"],["pendingReceipts","transactions"],["pendingReceipts","incomeOccurrences"]],
  "income-work":[["incomeSources","incomeProfiles","legacySettings"],["incomeSources","incomeOccurrences","legacySettings"],["jobOffers","incomeProfiles"],["serviceRecords"],["incomeDelays","incomeOccurrences"]],
  "financial-protection":[["protectionPlans","reserveTargets"],["scenarios","incomeProfiles"],["budgetModes","preferences","scenarios"],["recoverySteps","reviewLogs"]],
  budget:[["budgets","categories"],["budgets","transactions"],["envelopes","preferences"],["budgetModes","budgetScenarioAssumptions"],["budgetModes","preferences"]],
  commitments:[["commitments"],["annualObligations"],["familyObligations","sharedExpenses"],["utilityBills","meterReadings"],["utilityBills","commitments"]],
  routines:[["subscriptions","subscriptionAudit"],["routines"],["scheduleSkips","routines","subscriptions"],["subscriptionAudit","subscriptions"]],
  calendar:[["incomeOccurrences","pendingReceipts","commitments","annualObligations","routines","subscriptions"],["commitments","incomeOccurrences","annualObligations"],["creditCards","utilityBills","meterReadings"],["customReminders"]],
  shopping:[["marketProducts","shoppingQueue","productStock"],["marketCart","marketHistory","shoppingQueue"],["priceHistory","priceCorrections","marketHistory"],["productStock","marketProducts"],["purchaseWishlist","impulseQueue"],["purchasePlans"]],
  vault:[["accounts"],["goals","goalLayers"],["goals","reserveTargets"],["transactions","accounts"]],
  "goals-projects":[["goals","goalLayers","reserveTargets"],["projects","transactions"],["sharedExpenses"],["educationCases"],["purchaseWishlist","purchasePlans"]],
  "credit-assets":[["creditCards","transactions"],["purchasePlans","liabilities","transactions"],["utilityBills","meterReadings"],["assets","transactions"],["liabilities"],["monthClosures","transactions","auditLog"]],
  administration:[["settings","legacySettings","sourceMetadata"],["categories","preferences"],["alertRules","customReminders","settings"],["sourceMetadata","legacySource","reviewLogs"],["auditLog","recoverySteps","legacySource"],["retentionArchive","monthClosures"],["legacySource","sourceMetadata"]]
};

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[char]);
}
function valueFor(state, key) {
  return state[key] !== undefined ? state[key] : state.financialWorkspace?.[key];
}
function records(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") {
    return Object.entries(value).map(([id,item]) => ({
      id, ...(item && typeof item === "object" ? item : { value:item })
    }));
  }
  return [];
}
function labelOf(item) {
  return item.name ?? item.title ?? item.description ?? item.source ??
    item.provider ?? item.label ?? item.id ?? "Registo";
}
function hintOf(item) {
  return item.date ?? item.dueDate ?? item.expectedDate ?? item.frequency ??
    item.status ?? item.kind ?? item.month ?? "";
}
function amountOf(item) {
  const cents = item.amountCents ?? item.targetCents ?? item.limitCents ??
    item.currentValueCents ?? item.valueCents;
  if (!Number.isSafeInteger(cents)) return "";
  let currency = "BRL", locale = "en-CA";
  try {
    currency = globalThis.localStorage?.getItem("financial-power.active-profile.v1") ?? "BRL";
    locale = globalThis.localStorage?.getItem("spantial.interface-language.v1") ?? "en-CA";
  } catch {}
  return " · " + (cents / 100).toLocaleString(locale, { style:"currency", currency });
}
function countOf(state, keys) {
  return keys.reduce((total,key) => total + records(valueFor(state,key)).length, 0);
}
function previewOf(state, keys) {
  const items = [];
  for (const key of keys) {
    for (const item of records(valueFor(state,key)).slice(0,3-items.length)) {
      items.push({ key, label:labelOf(item), hint:hintOf(item), amount:amountOf(item) });
    }
    if (items.length >= 3) break;
  }
  return items;
}
export function renderDistributedContent(state, moduleId) {
  const definition = getModuleContent(moduleId);
  if (!definition) return "";
  const workspace = state.financialWorkspace ?? {};
  const sources = DATA_BY_MODULE[moduleId] ?? [];
  const sections = definition.sections.map(([title,description],index) => {
    const keys = sources[index] ?? [];
    const count = countOf(state,keys);
    const preview = previewOf(state,keys);
    const chips = keys.map(key =>
      '<span class="distribution-chip">'+esc(key)+' · '+records(valueFor(state,key)).length+'</span>'
    ).join("");
    const rows = preview.length
      ? '<div class="distribution-preview">'+preview.map(item =>
          '<div><b>'+esc(item.label)+'</b><small>'+esc(item.key)+
          (item.hint ? ' · '+esc(item.hint) : '')+esc(item.amount)+'</small></div>'
        ).join("")+'</div>'
      : '<p class="distribution-empty">Nenhum registo nesta colecção neste dispositivo. O destino e a secção estão definidos.</p>';
    return '<article class="distribution-section" data-distribution-section="'+index+'">'+
      '<div class="distribution-section-head"><div><h3>'+esc(title)+'</h3><p>'+esc(description)+'</p></div>'+
      '<strong class="distribution-count">'+count+'</strong></div>'+
      '<div class="distribution-chips">'+chips+'</div>'+rows+'</article>';
  }).join("");
  const sourceHeadings = LEGACY_HEADINGS_BY_MODULE[moduleId] ?? [];
  const headingList = '<section class="distribution-source-headings"><div class="distribution-section-head"><div><h3>Conteúdos originais identificados</h3><p>Itens de interface e painéis detectados na aplicação V16.3 e atribuídos a este módulo.</p></div><strong class="distribution-count">'+sourceHeadings.length+'</strong></div><ul>'+sourceHeadings.map(title=>'<li>'+esc(title)+'</li>').join("")+'</ul></section>';
  const origin = definition.legacyViews.join(", ") || definition.relatedViews.join(", ") || "conteúdo transversal";
  const note = workspace.sourceMetadata?.preservedRaw && workspace.legacySource
    ? "Origem V16 preservada integralmente neste dispositivo. Os registos normalizados aparecem nas colecções acima; campos ainda não reconhecidos permanecem na cópia original."
    : "Colecções ligadas ao estado canónico V4. A importação V16 ainda não foi executada neste dispositivo.";
  return '<section class="distribution-panel" data-distribution-module="'+esc(moduleId)+'">'+
    '<div class="distribution-panel-head"><div><p class="eyebrow">DISTRIBUIÇÃO V16.3</p><h2>Conteúdo deste módulo</h2>'+
    '<p>'+esc(definition.description)+'</p></div><span class="distribution-origin">Origem: '+esc(origin)+'</span></div>'+
    '<div class="distribution-grid">'+sections+'</div>'+headingList+'<p class="distribution-preservation">'+esc(note)+'</p></section>';
}
