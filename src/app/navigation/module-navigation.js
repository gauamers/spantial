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
  "occasional-income": "Occasional income one-off income",
  "income-work": "Income and work jobs employment salary",
  commitments: "Commitments bills due dates obligations",
  calendar: "Financial calendar",
  vault: "Vault reserves accounts savings"
});

export { MODULE_GROUPS, getModuleGroup };

export function renderPrimaryModuleCard(group, visitCount, escapeHtml) {
  const safe = escapeHtml;
  const primary = MODULE_BY_ID.get(group.defaultModule);
  const workAreas = group.ids.map(id => MODULE_BY_ID.get(id)).filter(Boolean);
  if (!primary) return "";

  const workAreaLinks = workAreas.filter(item => item.id !== group.defaultModule);
  const searchable = [
    group.label,
    group.description,
    ...workAreas.map(item => item.label),
    ...workAreas.map(item => AREA_SEARCH_NAMES[item.id] || "")
  ].join(" ").toLocaleLowerCase("en-CA");

  const shortcuts = workAreaLinks.map(item =>
    '<button type="button" class="command-module-card command-workarea-shortcut" data-module="' + safe(item.id) +
    '" aria-label="Open ' + safe(AREA_SEARCH_NAMES[item.id] || item.label) + '" title="' + safe(item.label) + '">' +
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
    const module = MODULE_BY_ID.get(id);
    if (!module) return "";
    const current = module.id === activeId;
    return '<button type="button" class="module-context-link' + (current ? ' is-active' : '') +
      '" data-workspace-module="' + safe(module.id) + '"' +
      (current ? ' aria-current="page"' : '') + '>' + safe(module.label) + '</button>';
  }).join("");

  return '<nav class="module-context-nav" aria-label="' + safe(group.label) + ' work areas">' +
    '<div class="module-context-heading"><span>IN THIS SPACE</span><strong>' + safe(group.label) + '</strong></div>' +
    '<div class="module-context-links">' + links + '</div></nav>';
}
