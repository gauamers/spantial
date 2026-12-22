import { createEmptyFinancialWorkspace } from "../operations/financial-workspace.js";

export const CURRENT_SCHEMA_VERSION = 4;
const stamp = () => new Date().toISOString();

export function createEmptyState(options = {}) {
  const currency = String(options.currency ?? "BRL").toUpperCase();
  if (!["BRL", "CAD"].includes(currency)) throw new RangeError("Moeda de perfil não suportada.");
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    accounts: [{ id: "cash", name: currency === "CAD" ? "Cash" : "Carteira", type: "cash", openingBalanceCents: 0, currency, archivedAt: null }],
    transactions: [], incomeSources: [], incomeOccurrences: [], commitments: [],
    recurrenceRules: [], creditCards: [], assets: [], budgets: [], shoppingLists: [],
    goals: [], projects: [], protectionPlans: [], auditLog: [],
    financialWorkspace: createEmptyFinancialWorkspace(),
    settings: { discipline: "balanced", currency },
    metadata: { createdAt: stamp(), updatedAt: stamp() }
  };
}

export function appendAudit(state, action, entity, entityId, details = {}) {
  return {
    ...state,
    auditLog: [...state.auditLog, { id: crypto.randomUUID(), action, entity, entityId, at: stamp(), details }],
    metadata: { ...state.metadata, updatedAt: stamp() }
  };
}
