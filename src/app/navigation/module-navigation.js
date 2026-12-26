import { MODULES } from "../module-registry.js";

const MODULE_BY_ID = new Map(MODULES.map(module => [module.id, module]));

export const BANKING_SECTIONS = Object.freeze([
  Object.freeze({ id: "home", label: "Início", defaultModule: "overview", moduleIds: ["overview", "vault", "credit-assets"] }),
  Object.freeze({ id: "activity", label: "Atividade", defaultModule: "cashflow", moduleIds: ["cashflow", "occasional-income", "income-work"] }),
  Object.freeze({ id: "planning", label: "Planejamento", defaultModule: "budget", moduleIds: ["budget", "commitments", "routines", "calendar", "goals-projects", "intelligence", "financial-protection", "shopping", "administration"] })
]);

export function getBankingSection(moduleId) {
  return BANKING_SECTIONS.find(section => section.moduleIds.includes(moduleId)) ?? null;
}

export function assertBankingSections() {
  const ids = BANKING_SECTIONS.flatMap(section => section.moduleIds);
  return BANKING_SECTIONS.length === 3 &&
    ids.length === MODULES.length &&
    new Set(ids).size === MODULES.length &&
    MODULES.every(module => ids.includes(module.id)) &&
    BANKING_SECTIONS.every(section => section.moduleIds.includes(section.defaultModule));
}

export function renderBankingSectionNavigation() { return ""; }
