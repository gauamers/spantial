export const MODULES = Object.freeze([
  { id: "overview", label: "Visão geral" },
  { id: "intelligence", label: "Inteligência financeira" },
  { id: "cashflow", label: "Fluxo financeiro" },
  { id: "occasional-income", label: "Entradas avulsas" },
  { id: "income-work", label: "Renda e trabalho" },
  { id: "financial-protection", label: "Protecção financeira" },
  { id: "budget", label: "Orçamento" },
  { id: "commitments", label: "Compromissos" },
  { id: "routines", label: "Rotinas e assinaturas" },
  { id: "calendar", label: "Calendário financeiro" },
  { id: "shopping", label: "Compras e abastecimento" },
  { id: "vault", label: "Contas" },
  { id: "goals-projects", label: "Metas e projectos" },
  { id: "credit-assets", label: "Cartões e crédito" },
  { id: "administration", label: "Administração e integridade" }
].map(module => Object.freeze(module)));

export function getModule(id) {
  return MODULES.find(module => module.id === id) ?? null;
}

export function assertModuleRegistry() {
  const ids = MODULES.map(module => module.id);
  if (MODULES.length !== 15 || new Set(ids).size !== 15) {
    throw new Error("O registo de navegação deve conter exactamente 15 módulos únicos.");
  }
  return true;
}
