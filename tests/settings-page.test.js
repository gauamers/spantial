import test from "node:test";
import assert from "node:assert/strict";
import { renderSettingsPage } from "../src/app/settings/settings-page.js";
import { readDisplayPreferences } from "../src/app/settings/display-preferences.js";

test("Settings exposes appearance, regional, financial and data controls in one dedicated destination", () => {
  const markup = renderSettingsPage({
    section: "appearance",
    preferences: readDisplayPreferences({ getItem: () => null }),
    environmentSettings: '<form id="environment-settings-form"></form>',
    financialProfile: '<form id="global-profile-form"></form>'
  });

  for (const section of ["appearance", "language", "financial", "data"]) {
    assert.match(markup, new RegExp('data-settings-section="' + section + '"'));
  }
  for (const preference of ["theme", "textSize", "density", "motion"]) {
    assert.match(markup, new RegExp('data-display-setting="' + preference + '"'));
  }
  const languageSection = renderSettingsPage({
    section: "language",
    preferences: readDisplayPreferences({ getItem: () => null }),
    environmentSettings: '<form id="environment-settings-form"></form>'
  });
  const financialSection = renderSettingsPage({
    section: "financial",
    preferences: readDisplayPreferences({ getItem: () => null }),
    financialProfile: '<form id="global-profile-form"></form>'
  });
  assert.match(languageSection, /environment-settings-form/);
  assert.match(financialSection, /global-profile-form/);
  const dataSection = renderSettingsPage({
    section: "data",
    preferences: readDisplayPreferences({ getItem: () => null })
  });
  assert.match(dataSection, /Export financial backup/);
  assert.match(dataSection, /Restore from backup/);
});

test("Settings renders the selected appearance choices as pressed controls", () => {
  const markup = renderSettingsPage({
    preferences: { theme: "light", textSize: "large", density: "compact", motion: "reduced" }
  });
  assert.match(markup, /data-display-value="light" aria-pressed="true"/);
  assert.match(markup, /data-display-value="large" aria-pressed="true"/);
  assert.match(markup, /data-display-value="compact" aria-pressed="true"/);
  assert.match(markup, /data-display-value="reduced" aria-pressed="true"/);
});

test("Settings navigation sections are accessible and identify the current section", () => {
  const markup = renderSettingsPage({
    section: "data",
    preferences: { theme: "dark", textSize: "normal", density: "comfortable", motion: "system" }
  });
  assert.match(markup, /data-settings-section="data" aria-current="page"/);
  assert.match(markup, /Your records stay under your control/);
});
