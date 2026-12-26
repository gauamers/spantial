export const BANKING_HUB_MODULE_IDS = Object.freeze([
  "vault",
  "credit-assets",
  "cashflow",
  "budget",
  "commitments",
  "routines",
  "calendar",
  "goals-projects",
  "intelligence",
  "financial-protection",
  "occasional-income",
  "income-work",
  "shopping",
  "administration"
]);

export const HUB_DEFAULT_TAB_BY_MODULE = Object.freeze({
  vault: "overview",
  "credit-assets": "overview",
  cashflow: "activity",
  budget: "overview",
  commitments: "upcoming",
  routines: "recurring",
  calendar: "calendar",
  "goals-projects": "goals",
  intelligence: "overview",
  "financial-protection": "coverage",
  "occasional-income": "forecast",
  "income-work": "sources",
  shopping: "lists",
  administration: "backup"
});

export function isBankingHubModule(moduleId) {
  return BANKING_HUB_MODULE_IDS.includes(moduleId);
}

export function getHubDefaultTab(moduleId) {
  return HUB_DEFAULT_TAB_BY_MODULE[moduleId] ?? "overview";
}
