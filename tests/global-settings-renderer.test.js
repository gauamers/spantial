import test from "node:test";
import assert from "node:assert/strict";
import { createGlobalSettingsRenderer } from "../src/app/settings/global-settings-renderer.js";

test("global profile renderer uses injected employment and discipline catalogs", () => {
  const render = createGlobalSettingsRenderer({
    readFinancialProfile: () => ({
      employmentStatus: "employed",
      employmentType: "full-time",
      incomeFrequency: "monthly",
      incomeStability: "stable",
      householdSize: "2",
      discipline: "balanced",
      financialMode: "normal",
      forecastMonths: "6",
      emergencyMonths: "3",
      referenceNetIncomeCents: 350000
    }),
    employmentTypes: [["full-time", "Tempo integral"]],
    disciplineModes: [["balanced", "Equilibrado"]]
  });

  const html = render({ any: "state" });
  assert.match(html, /Tipo de trabalho principal/);
  assert.match(html, /value="full-time" selected>Tempo integral/);
  assert.match(html, /value="balanced" selected>Equilibrado/);
  assert.match(html, /value="3500\.00"/);
  assert.match(html, /Guardar configuração global/);
});
