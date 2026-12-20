import { createEmptyState, CURRENT_SCHEMA_VERSION } from "../domain/core/financial-state.js";
import { normalizeFinancialWorkspace, validateFinancialWorkspace } from "../domain/operations/financial-workspace.js";
import { validateAccounts } from "../domain/core/accounts.js";
import { isISODate, isPaymentMethod } from "../domain/core/ledger.js";
import { previewLegacyImport } from "../domain/migration/legacy-import.js";

const KEY = "financial-power.v1";
const BACKUP_KEY = "financial-power.recovery-backup.v1";
const LEGACY_KEYS = ["porquinho.financeiro.v4", "porquinho.financeiro.v3", "porquinho.financeiro.v2", "porquinho.financeiro.v1"];

function migrateV1ToV2(old) {
  return {
    ...createEmptyState(), ...old, schemaVersion: 2,
    incomeSources: old.incomeSources ?? [], incomeOccurrences: old.incomeOccurrences ?? [],
    commitments: old.commitments ?? old.plannedPayments ?? [], recurrenceRules: old.recurrenceRules ?? [],
    creditCards: old.creditCards ?? [], assets: old.assets ?? [], budgets: old.budgets ?? [],
    shoppingLists: old.shoppingLists ?? [], goals: old.goals ?? [], projects: old.projects ?? [],
    protectionPlans: old.protectionPlans ?? [], auditLog: old.auditLog ?? [],
    settings: { discipline: "balanced", currency: "BRL", ...(old.settings ?? {}) }
  };
}
function migrateV2ToV3(old) {
  return {
    ...createEmptyState(), ...old, schemaVersion: 3,
    recurrenceRules: old.recurrenceRules ?? [], creditCards: old.creditCards ?? [],
    assets: old.assets ?? [], budgets: old.budgets ?? [], shoppingLists: old.shoppingLists ?? [],
    goals: old.goals ?? [], projects: old.projects ?? [], protectionPlans: old.protectionPlans ?? [],
    auditLog: old.auditLog ?? [], settings: { discipline: "balanced", currency: "BRL", ...(old.settings ?? {}) }
  };
}
function migrateV3ToV4(old) {
  return {
    ...createEmptyState(), ...old, schemaVersion: 4,
    financialWorkspace: normalizeFinancialWorkspace(old.financialWorkspace),
    settings: { discipline: "balanced", currency: "BRL", ...(old.settings ?? {}) }
  };
}
export function migrateState(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("O conteúdo armazenado não é um objecto financeiro.");
  let value = data;
  if (value.schemaVersion === 1) value = migrateV1ToV2(value);
  if (value.schemaVersion === 2) value = migrateV2ToV3(value);
  if (value.schemaVersion === 3) value = migrateV3ToV4(value);
  if (value.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    throw new Error("Versão de dados não suportada: " + (value.schemaVersion ?? "ausente") + ". O original foi preservado.");
  }
  return { ...value, financialWorkspace: normalizeFinancialWorkspace(value.financialWorkspace) };
}
export function validateState(data) {
  if (!data || data.schemaVersion !== CURRENT_SCHEMA_VERSION ||
      !Array.isArray(data.accounts) || !Array.isArray(data.transactions) || !data.settings) {
    throw new Error("Estrutura financeira incompatível. Os dados originais foram preservados.");
  }
  validateAccounts(data.accounts);
  if (!data.accounts.length) throw new Error("Conta financeira obrigatória: é necessário manter pelo menos uma conta.");
  validateFinancialWorkspace(data.financialWorkspace);
  const accountIds = new Set(data.accounts.map(account => account.id));
  const transactionIds = new Set();
  for (const tx of data.transactions) {
    if (!tx || typeof tx.id !== "string" || transactionIds.has(tx.id)) throw new Error("Movimentação sem identificador único.");
    transactionIds.add(tx.id);
    if (!["income", "expense", "transfer"].includes(tx.type) ||
        !["pending", "confirmed", "cancelled"].includes(tx.status)) throw new Error("Tipo ou estado de movimentação inválido.");
    if (!Number.isSafeInteger(tx.amountCents) || tx.amountCents <= 0 ||
        !isISODate(tx.date) || !accountIds.has(tx.accountId)) throw new Error("Movimentação contém valor, data ou conta inválida.");
    if (!isPaymentMethod(tx.paymentMethod ?? null)) throw new Error("Movimentação contém meio de pagamento inválido.");
    if (tx.type === "transfer" &&
        (!accountIds.has(tx.destinationAccountId) || tx.destinationAccountId === tx.accountId)) {
      throw new Error("Transferência com destino inválido.");
    }
    if (tx.type !== "transfer" && tx.destinationAccountId != null) {
      throw new Error("Movimentação que não é transferência não pode indicar conta de destino.");
    }
    if (tx.description != null && (typeof tx.description !== "string" || tx.description.length > 180)) {
      throw new Error("Descrição de movimentação inválida.");
    }
  }
  const collections = ["incomeSources","incomeOccurrences","commitments","recurrenceRules","creditCards","assets","budgets","shoppingLists","goals","projects","protectionPlans","auditLog"];
  for (const key of collections) if (!Array.isArray(data[key])) throw new Error("Colecção inválida: " + key);
  for (const card of data.creditCards) if (!accountIds.has(card.accountId)) throw new Error("Cartão aponta para uma conta inexistente.");
  for (const goal of data.goals) if (!accountIds.has(goal.reserveAccountId)) throw new Error("Meta aponta para uma conta de reserva inexistente.");
  return data;
}
export function loadState(storage = globalThis.localStorage) {
  try {
    let raw = storage.getItem(KEY);
    let sourceKey = KEY;
    if (raw === null) {
      for (const legacyKey of LEGACY_KEYS) {
        const candidate = storage.getItem(legacyKey);
        if (candidate !== null) { raw = candidate; sourceKey = legacyKey; break; }
      }
    }
    if (raw === null) return { state: createEmptyState(), status: "new", warning: null };
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch { throw new Error("JSON corrompido em " + sourceKey + ". O original foi preservado."); }
    const originalSchemaVersion = parsed?.schemaVersion;
    const isLegacyPayload = originalSchemaVersion === 10 ||
      (sourceKey !== KEY && ![1, 2, 3, 4].includes(originalSchemaVersion));
    if (isLegacyPayload) parsed = previewLegacyImport(parsed).state;
    const migrated = migrateState(parsed);
    validateState(migrated);
    const canonicalRaw = JSON.stringify(migrated);
    const needsWrite = sourceKey !== KEY || raw !== canonicalRaw;
    if (needsWrite) {
      storage.setItem(BACKUP_KEY, raw);
      storage.setItem(KEY, canonicalRaw);
    }
    const wasMigrated = !isLegacyPayload && originalSchemaVersion !== CURRENT_SCHEMA_VERSION;
    return {
      state: migrated,
      status: sourceKey !== KEY ? "legacy-imported" : wasMigrated ? "migrated" : "loaded",
      warning: null, sourceKey
    };
  } catch (error) {
    return { state: null, status: "recovery-required", warning: error.message };
  }
}
export function saveState(state, storage = globalThis.localStorage) {
  validateState(state);
  const raw = JSON.stringify(state);
  const previous = storage.getItem(KEY);
  if (previous !== null) storage.setItem(BACKUP_KEY, previous);
  storage.setItem(KEY, raw);
  return { saved: true, bytes: new Blob([raw]).size };
}
export function exportBackup(state) {
  validateState(state);
  return new Blob([JSON.stringify({
    app: "FINANCIAL Power", format: "financial-power-backup",
    exportedAt: new Date().toISOString(), ...state
  }, null, 2)], { type: "application/json" });
}
export function parseImport(raw) {
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  const migrated = migrateState(parsed);
  validateState(migrated);
  return migrated;
}
export function restoreBackup(raw, storage = globalThis.localStorage) {
  const migrated = parseImport(raw);
  const previous = storage.getItem(KEY);
  if (previous !== null) storage.setItem(BACKUP_KEY, previous);
  storage.setItem(KEY, JSON.stringify(migrated));
  return migrated;
}
export function readRecoveryBackup(storage = globalThis.localStorage) { return storage.getItem(BACKUP_KEY); }
export function diagnoseState(state) {
  const issues = [];
  if (!state || state.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    issues.push({ severity: "error", code: "schema", message: "Versão ou estado inválido." });
  } else {
    const ids = new Set();
    for (const tx of state.transactions) {
      if (ids.has(tx.id)) issues.push({ severity: "error", code: "duplicate-id", message: "ID de movimentação duplicado: " + tx.id });
      ids.add(tx.id);
      if (!state.accounts.some(account => account.id === tx.accountId)) issues.push({ severity: "error", code: "orphan-account", message: "Movimentação sem conta: " + tx.id });
    }
    const fingerprints = new Map();
    for (const tx of state.transactions) {
      const key = [tx.type, tx.date, tx.amountCents, tx.accountId, tx.description].join("|");
      if (fingerprints.has(key)) issues.push({ severity: "warning", code: "possible-duplicate", message: "Possível duplicidade: " + fingerprints.get(key) + " / " + tx.id });
      else fingerprints.set(key, tx.id);
    }
    for (const commitment of state.commitments) {
      if (commitment.status === "paid" && !commitment.transactionId) issues.push({ severity: "warning", code: "paid-without-ledger", message: "Compromisso pago sem movimento associado: " + commitment.id });
    }
  }
  return { ok: !issues.some(issue => issue.severity === "error"), issues, checkedAt: new Date().toISOString() };
}
