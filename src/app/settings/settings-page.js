import { DISPLAY_PREFERENCE_OPTIONS } from "./display-preferences.js";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[character]));
}

const SECTIONS = Object.freeze([
  Object.freeze({ id: "appearance", label: "Appearance", description: "Colour, readability, layout and motion." }),
  Object.freeze({ id: "language", label: "Language & currency", description: "Choose your interface language and financial profile." }),
  Object.freeze({ id: "financial", label: "Financial profile", description: "Set the assumptions used by forecasts and planning." }),
  Object.freeze({ id: "data", label: "Data & privacy", description: "Back up, restore and understand local storage." })
]);

function renderPreferenceGroup(key, title, description, choices, selected) {
  const options = choices.map(option =>
    '<button type="button" class="moneta-preference-choice' + (selected === option.value ? ' is-selected' : '') +
    '" data-display-setting="' + key + '" data-display-value="' + option.value + '"' +
    ' aria-pressed="' + (selected === option.value ? 'true' : 'false') + '">' +
    '<span class="moneta-preference-choice-mark" aria-hidden="true"></span>' +
    '<span class="moneta-preference-choice-copy"><strong>' + escapeHtml(option.label) + '</strong>' +
    '<small>' + escapeHtml(option.description) + '</small></span></button>'
  ).join("");
  return '<section class="moneta-preference-group"><header><h3>' + escapeHtml(title) +
    '</h3><p>' + escapeHtml(description) + '</p></header><div class="moneta-preference-choices">' +
    options + '</div></section>';
}

function renderAppearance(preferences) {
  return '<section class="moneta-settings-panel">' +
    '<div class="moneta-settings-panel-heading"><p class="moneta-overline">DISPLAY</p><h2>Make MONETA feel right.</h2>' +
    '<p>These choices affect the interface only. Your financial records remain unchanged.</p></div>' +
    renderPreferenceGroup("theme", "Colour theme", "Choose how the workspace is presented.", DISPLAY_PREFERENCE_OPTIONS.theme, preferences.theme) +
    renderPreferenceGroup("textSize", "Text size", "Text controls belong here, not on the financial dashboard.", DISPLAY_PREFERENCE_OPTIONS.textSize, preferences.textSize) +
    renderPreferenceGroup("density", "Information density", "Choose how much breathing room you want between panels.", DISPLAY_PREFERENCE_OPTIONS.density, preferences.density) +
    renderPreferenceGroup("motion", "Motion", "Respect accessibility preferences without sacrificing clarity.", DISPLAY_PREFERENCE_OPTIONS.motion, preferences.motion) +
    '</section>';
}

function renderDataAndPrivacy() {
  return '<section class="moneta-settings-panel">' +
    '<div class="moneta-settings-panel-heading"><p class="moneta-overline">YOUR INFORMATION</p><h2>Your records stay under your control.</h2>' +
    '<p>MONETA currently stores financial records in this browser on this device. A SOUTHSTAR HUB login does not mean these records are cloud-synchronised.</p></div>' +
    '<div class="moneta-privacy-facts">' +
    '<article><span class="moneta-privacy-icon" aria-hidden="true">▣</span><div><strong>Local-first storage</strong><p>Financial entries are kept in the browser profile used on this device.</p></div></article>' +
    '<article><span class="moneta-privacy-icon" aria-hidden="true">↗</span><div><strong>Backups are portable</strong><p>Export a backup before changing devices, clearing browser data or reinstalling the browser.</p></div></article>' +
    '<article><span class="moneta-privacy-icon" aria-hidden="true">⌁</span><div><strong>Restore with care</strong><p>Importing a backup replaces the current financial profile after validation.</p></div></article>' +
    '</div>' +
    '<div class="moneta-backup-actions"><button type="button" id="export" class="primary-button">Export financial backup</button>' +
    '<label class="moneta-import-button">Restore from backup<input id="import-file" type="file" accept="application/json,.json"></label></div>' +
    '</section>';
}

export function renderSettingsPage({ section = "appearance", preferences, environmentSettings = "", financialProfile = "" }) {
  const active = SECTIONS.some(item => item.id === section) ? section : "appearance";
  const tabs = SECTIONS.map(item =>
    '<button type="button" class="moneta-settings-tab' + (item.id === active ? ' is-active' : '') +
    '" data-settings-section="' + item.id + '"' + (item.id === active ? ' aria-current="page"' : '') + '>' +
    '<span>' + escapeHtml(item.label) + '</span><small>' + escapeHtml(item.description) + '</small></button>'
  ).join("");
  let content = renderAppearance(preferences);
  if (active === "language") content = environmentSettings;
  if (active === "financial") content = financialProfile;
  if (active === "data") content = renderDataAndPrivacy();
  return '<div class="moneta-settings-page">' +
    '<header class="moneta-settings-intro"><div><p class="moneta-overline">WORKSPACE CONTROL</p>' +
    '<h2>Make MONETA work the way you do.</h2><p>Manage the MONETA experience and the assumptions behind your financial workspace.</p></div>' +
    '<button type="button" class="moneta-settings-return" data-settings-back>Return to workspace <span aria-hidden="true">↗</span></button></header>' +
    '<div class="moneta-settings-layout"><nav class="moneta-settings-navigation" aria-label="Settings sections">' + tabs +
    '</nav><div class="moneta-settings-content">' + content + '</div></div></div>';
}
