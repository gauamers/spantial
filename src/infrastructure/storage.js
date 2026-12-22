import { createEmptyState, CURRENT_SCHEMA_VERSION } from "../domain/core/financial-state.js";
import { WORKSPACE_ARRAYS, normalizeFinancialWorkspace, validateFinancialWorkspace } from "../domain/operations/financial-workspace.js";
import { validateAccounts } from "../domain/core/accounts.js";
import { isISODate, isPaymentMethod } from "../domain/core/ledger.js";
import { previewLegacyImport } from "../domain/migration/legacy-import.js";

const KEY = "financial-power.v1";
const BACKUP_KEY = "financial-power.recovery-backup.v1";
const ACTIVE_PROFILE_KEY = "financial-power.active-profile.v1";
const PROFILE_KEY = currency => "financial-power.profile." + currency + ".v1";
const PROFILE_BACKUP_KEY = currency => BACKUP_KEY + "." + currency;
const SUPPORTED_CURRENCIES = new Set(["BRL", "CAD"]);
function normaliseCurrency(value) {
  const currency = String(value ?? "BRL").toUpperCase();
  if (!SUPPORTED_CURRENCIES.has(currency)) throw new RangeError("Perfil monetário não suportado: " + currency);
  return currency;
}
export function getActiveFinancialCurrency(storage) {
  const target = resolveStorage(storage);
  return normaliseCurrency(target.getItem(ACTIVE_PROFILE_KEY) ?? "BRL");
}
export function setActiveFinancialCurrency(currency, storage) {
  const target = resolveStorage(storage);
  const selected = normaliseCurrency(currency);
  target.setItem(ACTIVE_PROFILE_KEY, selected);
  return selected;
}
const LEGACY_KEYS = ["porquinho.financeiro.v4", "porquinho.financeiro.v3", "porquinho.financeiro.v2", "porquinho.financeiro.v1"];

function resolveStorage(storage) {
  const target = storage ?? globalThis.localStorage;
  if (!target || typeof target.getItem !== "function" || typeof target.setItem !== "function") {
    throw new Error("O armazenamento local não está disponível neste navegador.");
  }
  return target;
}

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
  const currency = normaliseCurrency(value.settings?.currency ?? "BRL");
  return {
    ...value,
    accounts: value.accounts.map(account => ({ ...account, currency: account.currency ?? currency })),
    settings: { ...value.settings, currency },
    financialWorkspace: normalizeFinancialWorkspace(value.financialWorkspace)
  };
}
function validateEntityRecords(collection, label) {
  if (!Array.isArray(collection)) throw new Error("Colecção inválida: " + label);
  const ids = new Set();
  for (let index = 0; index < collection.length; index += 1) {
    const record = collection[index];
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new Error("Registo inválido em " + label + " na posição " + index + ".");
    }
    if (Object.hasOwn(record, "id")) {
      if (typeof record.id !== "string" || !record.id.trim()) {
        throw new Error("Identificador inválido em " + label + " na posição " + index + ".");
      }
      if (ids.has(record.id)) throw new Error("Identificador duplicado em " + label + ": " + record.id);
      ids.add(record.id);
    }
  }
  return true;
}

export function validateState(data) {
  if (!data || data.schemaVersion !== CURRENT_SCHEMA_VERSION ||
      !Array.isArray(data.accounts) || !Array.isArray(data.transactions) || !data.settings) {
    throw new Error("Estrutura financeira incompatível. Os dados originais foram preservados.");
  }
  validateAccounts(data.accounts);
  const profileCurrency = normaliseCurrency(data.settings.currency ?? "BRL");
  if (data.accounts.some(account => account.currency !== profileCurrency)) {
    throw new Error("Todas as contas devem pertencer ao mesmo perfil monetário.");
  }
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
  for (const key of collections) validateEntityRecords(data[key], key);
  for (const key of WORKSPACE_ARRAYS) validateEntityRecords(data.financialWorkspace[key], "financialWorkspace." + key);
  for (const card of data.creditCards) if (!accountIds.has(card.accountId)) throw new Error("Cartão aponta para uma conta inexistente.");
  for (const goal of data.goals) if (!accountIds.has(goal.reserveAccountId)) throw new Error("Meta aponta para uma conta de reserva inexistente.");
  return data;
}
export function loadState(storage, requestedCurrency) {
  try {
    storage = resolveStorage(storage);
    const currency = normaliseCurrency(requestedCurrency ?? getActiveFinancialCurrency(storage));
    let raw = storage.getItem(PROFILE_KEY(currency));
    let sourceKey = PROFILE_KEY(currency);
    let compatibilityMirrorSafe = true;
    if (raw === null) {
      const compatibilityRaw = storage.getItem(KEY);
      if (compatibilityRaw !== null) {
        try {
          const compatibilityState = JSON.parse(compatibilityRaw);
          const compatibilityCurrency = normaliseCurrency(compatibilityState.settings?.currency ?? "BRL");
          if (compatibilityCurrency === currency) {
            raw = compatibilityRaw;
            sourceKey = KEY;
          } else {
            if (storage.getItem(PROFILE_KEY(compatibilityCurrency)) === null) {
              const preserved = migrateState(compatibilityState);
              preserved.settings = { ...preserved.settings, currency: compatibilityCurrency };
              preserved.accounts = preserved.accounts.map(account => ({ ...account, currency: account.currency ?? compatibilityCurrency }));
              validateState(preserved);
              storage.setItem(PROFILE_BACKUP_KEY(compatibilityCurrency), compatibilityRaw);
              storage.setItem(PROFILE_KEY(compatibilityCurrency), JSON.stringify(preserved));
            }
          }
        } catch {
          if (currency === "BRL") { raw = compatibilityRaw; sourceKey = KEY; }
          else compatibilityMirrorSafe = false;
        }
      }
    }
    if (raw === null && currency === "BRL") {
      for (const legacyKey of LEGACY_KEYS) {
        const candidate = storage.getItem(legacyKey);
        if (candidate !== null) { raw = candidate; sourceKey = legacyKey; break; }
      }
    }
    if (raw === null) {
      const fresh = createEmptyState({ currency });
      fresh.settings.currency = currency;
      fresh.accounts = fresh.accounts.map(account => ({ ...account, currency }));
      const freshRaw = JSON.stringify(fresh);
      storage.setItem(PROFILE_KEY(currency), freshRaw);
      if (getActiveFinancialCurrency(storage) === currency && compatibilityMirrorSafe) storage.setItem(KEY, freshRaw);
      return { state: fresh, status: currency === "BRL" ? "new" : "new-profile", warning: null, currency };
    }
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch { throw new Error("JSON corrompido em " + sourceKey + ". O original foi preservado."); }
    const originalSchemaVersion = parsed?.schemaVersion;
    const isLegacyPayload = originalSchemaVersion === 10 ||
      (sourceKey !== PROFILE_KEY(currency) && sourceKey !== KEY && ![1, 2, 3, 4].includes(originalSchemaVersion));
    if (isLegacyPayload) parsed = previewLegacyImport(parsed).state;
    const migrated = migrateState(parsed);
    if (migrated.settings?.currency && migrated.settings.currency !== currency) {
      throw new Error("Este conjunto de dados pertence ao perfil " + migrated.settings.currency + ", não ao perfil " + currency + ". O original foi preservado.");
    }
    migrated.settings = { ...migrated.settings, currency };
    migrated.accounts = migrated.accounts.map(account => ({ ...account, currency: account.currency ?? currency }));
    validateState(migrated);
    const canonicalRaw = JSON.stringify(migrated);
    const needsWrite = sourceKey !== PROFILE_KEY(currency) || raw !== canonicalRaw;
    if (needsWrite) {
      storage.setItem(PROFILE_BACKUP_KEY(currency), raw);
      storage.setItem(PROFILE_KEY(currency), canonicalRaw);
    }
    if (getActiveFinancialCurrency(storage) === currency && compatibilityMirrorSafe && storage.getItem(KEY) !== canonicalRaw) storage.setItem(KEY, canonicalRaw);
    const wasMigrated = !isLegacyPayload && originalSchemaVersion !== CURRENT_SCHEMA_VERSION;
    return {
      state: migrated,
      status: sourceKey === KEY ? (wasMigrated ? "migrated" : "profile-migrated") : sourceKey !== PROFILE_KEY(currency) ? "legacy-imported" : wasMigrated ? "migrated" : "loaded",
      warning: null, sourceKey, currency
    };
  } catch (error) {
    return { state: null, status: "recovery-required", warning: error.message };
  }
}
export function saveState(state, storage, requestedCurrency) {
  storage = resolveStorage(storage);
  const currency = normaliseCurrency(requestedCurrency ?? state?.settings?.currency ?? getActiveFinancialCurrency(storage));
  if (state?.settings?.currency !== currency) throw new Error("O estado não corresponde ao perfil monetário activo.");
  validateState(state);
  const raw = JSON.stringify(state);
  const profileKey = PROFILE_KEY(currency);
  const previous = storage.getItem(profileKey);
  if (previous !== null) storage.setItem(PROFILE_BACKUP_KEY(currency), previous);
  storage.setItem(profileKey, raw);
  if (getActiveFinancialCurrency(storage) === currency) {
    const legacyPrevious = storage.getItem(KEY);
    if (legacyPrevious !== null) storage.setItem(BACKUP_KEY, legacyPrevious);
    storage.setItem(KEY, raw);
  }
  return { saved: true, currency, bytes: new Blob([raw]).size };
}
export function exportBackup(state) {
  validateState(state);
  return new Blob([JSON.stringify({
    ...state,
    app: "SPANTIAL",
    format: "financial-power-backup",
    exportedAt: new Date().toISOString()
  }, null, 2)], { type: "application/json" });
}
export function parseImport(raw) {
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  const migrated = migrateState(parsed);
  validateState(migrated);
  return migrated;
}
export function restoreBackup(raw, storage) {
  storage = resolveStorage(storage);
  const migrated = parseImport(raw);
  const currency = normaliseCurrency(migrated.settings?.currency ?? getActiveFinancialCurrency(storage));
  migrated.settings = { ...migrated.settings, currency };
  saveState(migrated, storage, currency);
  setActiveFinancialCurrency(currency, storage);
  return migrated;
}
export function readRecoveryBackup(storage, currency) {
  const target = resolveStorage(storage);
  const selected = normaliseCurrency(currency ?? getActiveFinancialCurrency(target));
  return target.getItem(PROFILE_BACKUP_KEY(selected)) ?? (selected === "BRL" ? target.getItem(BACKUP_KEY) : null);
}
export function diagnoseState(state) {
  const issues = [];
  const report = (severity, code, message, entityId = null) => {
    issues.push({ severity, code, message, entityId });
  };
  if (!state || state.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    report("error", "schema", "Versão ou estado inválido.");
    return { ok: false, issues, checkedAt: new Date().toISOString() };
  }
  if (!Array.isArray(state.accounts) || !Array.isArray(state.transactions)) {
    report("error", "collections", "Contas ou movimentações não estão disponíveis como listas.");
    return { ok: false, issues, checkedAt: new Date().toISOString() };
  }
  const accountIds = new Set();
  for (const account of state.accounts) {
    if (!account || typeof account.id !== "string" || !account.id.trim()) {
      report("error", "invalid-account-id", "Existe uma conta sem identificador válido.");
      continue;
    }
    if (accountIds.has(account.id)) report("error", "duplicate-account-id", "Identificador de conta duplicado.", account.id);
    accountIds.add(account.id);
  }
  const transactionIds = new Set();
  const fingerprints = new Map();
  for (const tx of state.transactions) {
    if (!tx || typeof tx.id !== "string" || !tx.id.trim()) {
      report("error", "invalid-transaction-id", "Existe uma movimentação sem identificador válido.");
      continue;
    }
    if (transactionIds.has(tx.id)) report("error", "duplicate-id", "ID de movimentação duplicado: " + tx.id, tx.id);
    transactionIds.add(tx.id);
    if (!["income", "expense", "transfer"].includes(tx.type)) {
      report("error", "invalid-type", "Tipo de movimentação inválido.", tx.id);
    }
    if (!["pending", "confirmed", "cancelled"].includes(tx.status)) {
      report("error", "invalid-status", "Estado de movimentação inválido.", tx.id);
    }
    if (!isISODate(tx.date)) report("error", "invalid-date", "Data de movimentação inválida.", tx.id);
    if (!Number.isSafeInteger(tx.amountCents) || tx.amountCents <= 0) {
      report("error", "invalid-amount", "Valor de movimentação inválido.", tx.id);
    }
    if (!accountIds.has(tx.accountId)) report("error", "orphan-account", "Movimentação sem conta de origem válida: " + tx.id, tx.id);
    if (tx.type === "transfer") {
      if (!accountIds.has(tx.destinationAccountId)) report("error", "orphan-destination", "Transferência sem conta de destino válida: " + tx.id, tx.id);
      if (tx.destinationAccountId === tx.accountId) report("error", "self-transfer", "Transferência aponta para a própria conta: " + tx.id, tx.id);
    } else if (tx.destinationAccountId != null) {
      report("error", "unexpected-destination", "Movimentação que não é transferência contém destino: " + tx.id, tx.id);
    }
    if (!isPaymentMethod(tx.paymentMethod ?? null)) report("error", "invalid-payment-method", "Meio de pagamento inválido.", tx.id);
    if (!isISODate(tx.date) || !Number.isSafeInteger(tx.amountCents) || tx.amountCents <= 0) continue;
    const key = [tx.type, tx.date, tx.amountCents, tx.accountId, tx.destinationAccountId ?? "", String(tx.description ?? "").trim().toLocaleLowerCase("en-CA")].join("|");
    if (fingerprints.has(key)) report("warning", "possible-duplicate", "Possível duplicidade: " + fingerprints.get(key) + " / " + tx.id, tx.id);
    else fingerprints.set(key, tx.id);
  }
  const transactionById = new Map(state.transactions.filter(tx => tx?.id).map(tx => [tx.id, tx]));
  for (const commitment of Array.isArray(state.commitments) ? state.commitments : []) {
    if (commitment?.status === "paid" && !commitment.transactionId) {
      report("warning", "paid-without-ledger", "Compromisso pago sem movimento associado: " + commitment.id, commitment.id);
    } else if (commitment?.transactionId && !transactionById.has(commitment.transactionId)) {
      report("error", "orphan-commitment-transaction", "Compromisso aponta para uma movimentação inexistente: " + commitment.id, commitment.id);
    }
  }
  return { ok: !issues.some(issue => issue.severity === "error"), issues, checkedAt: new Date().toISOString() };
}
