import { MODULES } from "../module-registry.js";
import { MODULE_GROUPS, getModuleGroup } from "./module-groups.js";

const MODULE_BY_ID = new Map(MODULES.map(module => [module.id, module]));
const AREA_ICONS = Object.freeze({
  overview: "⌂", intelligence: "◈", cashflow: "⇄", "occasional-income": "＋",
  "income-work": "▤", budget: "▦", commitments: "◷", routines: "↻", calendar: "▦",
  "financial-protection": "⬡", vault: "▣", "goals-projects": "◎",
  "credit-assets": "▤", shopping: "▱", administration: "⚙"
});
const AREA_SEARCH_NAMES = Object.freeze({
  "occasional-income": "one-off income irregular receipts",
  "income-work": "jobs employment salary wages",
  commitments: "bills due dates obligations payments",
  calendar: "dates schedule financial calendar",
  vault: "accounts savings reserves cash"
});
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

const SECTION_ORDER = ["Workspace", "Understand", "Manage", "Protect & build", "Operations"];

export { MODULE_GROUPS, getModuleGroup };

function moduleName(id) {
  return MODULE_BY_ID.get(id)?.label ?? id;
}

export function renderSidebarNavigation(activeId, escapeHtml) {
  const safe = escapeHtml;
  const sections = SECTION_ORDER.map(section => {
    const groups = MODULE_GROUPS.filter(group => group.section === section);
    if (!groups.length) return "";
    const items = groups.map(group => {
      const active = group.ids.includes(activeId);
      const children = group.ids.filter(id => id !== group.defaultModule).map(id =>
        '<button type="button" class="moneta-side-child' + (id === activeId ? ' is-active' : '') +
        '" data-module="' + safe(id) + '"' + (id === activeId ? ' aria-current="page"' : '') +
        '><span>' + safe(moduleName(id)) + '</span></button>'
      ).join("");
      return '<div class="moneta-side-group' + (active ? ' is-current' : '') + '">' +
        '<button type="button" class="moneta-side-link' + (active ? ' is-active' : '') +
        '" data-module="' + safe(group.defaultModule) + '"' +
        (activeId === group.defaultModule ? ' aria-current="page"' : '') + '>' +
        '<span class="moneta-side-icon" aria-hidden="true">' + safe(group.icon) + '</span>' +
        '<span class="moneta-side-label">' + safe(group.label) + '</span>' +
        (group.ids.length > 1 ? '<span class="moneta-side-count">' + group.ids.length + '</span>' : '') +
        '</button>' + (children ? '<div class="moneta-side-children">' + children + '</div>' : '') +
        '</div>';
    }).join("");
    return '<section class="moneta-side-section"><h2>' + safe(section) + '</h2>' + items + '</section>';
  }).join("");
  return '<nav class="moneta-side-navigation" aria-label="Primary navigation">' + sections + '</nav>';
}

export function renderMobileNavigation(activeId, escapeHtml) {
  const safe = escapeHtml;
  const groups = MODULE_GROUPS.map(group => {
    const searchable = [
      group.label, group.description,
      ...group.ids.map(moduleName),
      ...group.ids.map(id => AREA_SEARCH_NAMES[id] || "")
    ].join(" ").toLocaleLowerCase("en-CA");
    const links = group.ids.map((id, index) => {
      const primary = id === group.defaultModule;
      const active = id === activeId;
      return '<button type="button" class="command-module-card moneta-mobile-nav-link' +
        (primary ? ' is-primary' : ' is-secondary') + (active ? ' is-active' : '') +
        '" data-module="' + safe(id) + '"' + (active ? ' aria-current="page"' : '') + '>' +
        '<span class="command-module-icon" aria-hidden="true">' + (AREA_ICONS[id] || group.icon) + '</span>' +
        '<span class="command-module-copy"><strong>' + safe(moduleName(id)) + '</strong>' +
        (primary ? '<small>' + safe(group.description) + '</small>' : '<small>' + safe(group.label) + '</small>') +
        '</span><span class="command-module-arrow" aria-hidden="true">↗</span></button>';
    }).join("");
    return '<section class="moneta-mobile-space" data-space-card="' + safe(group.id) +
      '" data-searchable="' + safe(searchable) + '">' +
      '<div class="moneta-mobile-space-heading"><span>' + safe(group.section) + '</span>' +
      '<small>' + group.ids.length + (group.ids.length === 1 ? ' area' : ' areas') + '</small></div>' +
      links + '</section>';
  }).join("");
  return '<div class="moneta-mobile-navigation">' +
    '<label class="moneta-navigation-search"><span aria-hidden="true">⌕</span>' +
    '<input id="command-module-search" type="search" autocomplete="off" placeholder="Search spaces and work areas" aria-label="Search spaces and work areas"></label>' +
    '<div class="moneta-mobile-space-list">' + groups + '</div>' +
    '<p class="command-module-empty" id="command-module-empty" hidden>No matching spaces or work areas were found.</p>' +
    '<button type="button" class="moneta-mobile-learning" data-command-open-learning><span aria-hidden="true">✧</span><span><strong>Learning centre</strong><small>Guides, tutorials and practical walkthroughs</small></span><b aria-hidden="true">↗</b></button>' +
    '</div>';
}

export function renderPrimaryModuleCard(group, visitCount, escapeHtml) {
  const safe = escapeHtml;
  const primary = MODULE_BY_ID.get(group.defaultModule);
  const workAreas = group.ids.map(id => MODULE_BY_ID.get(id)).filter(Boolean);
  if (!primary) return "";
  const workAreaLinks = workAreas.filter(item => item.id !== group.defaultModule);
  const searchable = [group.label, group.description, ...workAreas.map(item => item.label)]
    .join(" ").toLocaleLowerCase("en-CA");
  const shortcuts = workAreaLinks.map(item =>
    '<button type="button" class="command-module-card command-workarea-shortcut" data-module="' + safe(item.id) +
    '" aria-label="Open ' + safe(item.label) + '" title="' + safe(item.label) + '">' +
    '<span class="command-workarea-symbol" aria-hidden="true">' + (AREA_ICONS[item.id] ?? "·") + '</span>' +
    '<span>' + safe(item.label) + '</span><span class="command-workarea-arrow" aria-hidden="true">↗</span></button>'
  ).join("");
  return '<section class="command-space-card" data-space-card="' + safe(group.id) + '" data-searchable="' + safe(searchable) + '">' +
    '<button type="button" class="command-module-card command-module-primary" data-module="' + safe(primary.id) +
    '" data-primary-module="' + safe(group.id) + '" aria-label="Open ' + safe(group.label) + '">' +
    '<span class="command-module-icon" aria-hidden="true">' + safe(group.icon) + '</span>' +
    '<span class="command-module-copy"><span class="command-module-index">SPACE ' + String(MODULE_GROUPS.indexOf(group) + 1).padStart(2, "0") +
    (visitCount ? ' · RECENTLY USED' : '') + '</span><strong>' + safe(group.label) + '</strong><small>' + safe(group.description) + '</small></span>' +
    '<span class="command-module-meta">' + workAreas.length + (workAreas.length === 1 ? ' area' : ' areas') + '</span>' +
    '<span class="command-module-arrow" aria-hidden="true">↗</span></button>' +
    (shortcuts ? '<div class="command-space-workareas" aria-label="More work areas">' + shortcuts + '</div>' : '') +
    '</section>';
}

export function renderModuleContextNavigation(activeId, escapeHtml) {
  const group = getModuleGroup(activeId);
  if (!group || group.ids.length < 2) return "";
  const safe = escapeHtml;
  const links = group.ids.map(id => {
    const current = id === activeId;
    return '<button type="button" class="module-context-link' + (current ? ' is-active' : '') +
      '" data-workspace-module="' + safe(id) + '"' + (current ? ' aria-current="page"' : '') +
      '>' + safe(moduleName(id)) + '</button>';
  }).join("");
  return '<nav class="module-context-nav" aria-label="' + safe(group.label) + ' work areas">' +
    '<div class="module-context-heading"><span>IN THIS SPACE</span><strong>' + safe(group.label) + '</strong></div>' +
    '<div class="module-context-links">' + links + '</div></nav>';
}
