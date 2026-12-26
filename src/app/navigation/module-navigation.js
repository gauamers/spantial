import { MODULES } from "../module-registry.js";

const MODULE_BY_ID = new Map(MODULES.map(module => [module.id, module]));

export const BANKING_SECTIONS = Object.freeze([
  Object.freeze({ id: "account", label: "Conta", defaultModule: "overview", moduleIds: ["overview", "intelligence", "vault", "financial-protection"] }),
  Object.freeze({ id: "activity", label: "Atividade", defaultModule: "cashflow", moduleIds: ["cashflow", "occasional-income", "income-work"] }),
  Object.freeze({ id: "planning", label: "Planejamento", defaultModule: "budget", moduleIds: ["budget", "commitments", "routines", "calendar", "goals-projects"] }),
  Object.freeze({ id: "cards", label: "Cartões", defaultModule: "credit-assets", moduleIds: ["credit-assets"] }),
  Object.freeze({ id: "business", label: "Negócios", defaultModule: "shopping", moduleIds: ["shopping", "administration"] })
]);

export function getBankingSection(moduleId) {
  return BANKING_SECTIONS.find(section => section.moduleIds.includes(moduleId)) ?? null;
}

export function assertBankingSections() {
  const ids = BANKING_SECTIONS.flatMap(section => section.moduleIds);
  return BANKING_SECTIONS.length === 5 &&
    ids.length === MODULES.length &&
    new Set(ids).size === MODULES.length &&
    MODULES.every(module => ids.includes(module.id)) &&
    BANKING_SECTIONS.every(section => section.moduleIds.includes(section.defaultModule));
}

export function renderBankingSectionNavigation(activeId, escapeHtml) {
  const section = getBankingSection(activeId);
  if (!section || section.moduleIds.length < 2) return "";
  const safe = escapeHtml;
  const links = section.moduleIds.map(moduleId => {
    const item = MODULE_BY_ID.get(moduleId);
    const current = moduleId === activeId;
    return '<button type="button" class="moneta-finance-subtab' + (current ? ' is-active' : '') +
      '" data-module="' + safe(moduleId) + '"' +
      (current ? ' aria-current="page"' : '') + '>' +
      '<span>' + safe(item?.label ?? moduleId) + '</span></button>';
  }).join("");
  return '<nav class="moneta-finance-subnav-inner" aria-label="' + safe(section.label) + ' services">' +
    '<span class="moneta-finance-subnav-label">' + safe(section.label) + '</span>' +
    '<div class="moneta-finance-subnav-links">' + links + '</div></nav>';
}
