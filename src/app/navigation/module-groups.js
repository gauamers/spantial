export const MODULE_GROUPS = Object.freeze([
  Object.freeze({ id: "overview", label: "Overview", description: "A clear, current picture of your financial position.", icon: "⌂", ids: ["overview"], defaultModule: "overview" }),
  Object.freeze({ id: "insights", label: "Financial Insights", description: "Understand patterns, risks and the scenarios ahead.", icon: "◈", ids: ["intelligence"], defaultModule: "intelligence" }),
  Object.freeze({ id: "cash-flow", label: "Cash Flow & Income", description: "Bring your ledger, earnings and irregular receipts together.", icon: "⇄", ids: ["cashflow", "occasional-income", "income-work"], defaultModule: "cashflow" }),
  Object.freeze({ id: "budget", label: "Budget & Commitments", description: "Plan spending and keep every obligation visible.", icon: "▦", ids: ["budget", "commitments"], defaultModule: "budget" }),
  Object.freeze({ id: "routines", label: "Routines & Calendar", description: "Coordinate recurring activity, subscriptions and important dates.", icon: "◷", ids: ["routines", "calendar"], defaultModule: "routines" }),
  Object.freeze({ id: "protection", label: "Financial Protection & Reserves", description: "Organize emergency protection, accounts and reserves.", icon: "⬡", ids: ["financial-protection", "vault"], defaultModule: "financial-protection" }),
  Object.freeze({ id: "goals", label: "Goals & Projects", description: "Turn long-term intentions into measurable financial plans.", icon: "◎", ids: ["goals-projects"], defaultModule: "goals-projects" }),
  Object.freeze({ id: "credit", label: "Credit & Assets", description: "Track cards, liabilities, valuable assets and net worth.", icon: "▤", ids: ["credit-assets"], defaultModule: "credit-assets" }),
  Object.freeze({ id: "shopping", label: "Shopping & Supplies", description: "Manage purchasing, stock and household supplies.", icon: "▱", ids: ["shopping"], defaultModule: "shopping" }),
  Object.freeze({ id: "administration", label: "Administration & Integrity", description: "Control settings, backups, recovery and system health.", icon: "⚙", ids: ["administration"], defaultModule: "administration" })
]);

export function getModuleGroup(moduleId) {
  return MODULE_GROUPS.find(group => group.ids.includes(moduleId)) ?? null;
}

export function assertModuleGroups() {
  const allIds = MODULE_GROUPS.flatMap(group => group.ids);
  return MODULE_GROUPS.length === 10 &&
    new Set(allIds).size === 15 &&
    allIds.length === 15 &&
    MODULE_GROUPS.every(group => group.ids.includes(group.defaultModule));
}
