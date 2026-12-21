import test from "node:test";
import assert from "node:assert/strict";
import { translateUiText } from "../src/app/localization.js";

test("the two limit forms use clear Canadian English labels", () => {
  assert.equal(translateUiText("Novo registo"), "New entry");
  assert.equal(translateUiText("Limites pessoais de utilização"), "Personal spending limits");
  assert.equal(translateUiText("Nome do limite"), "Limit name");
  assert.equal(translateUiText("Período"), "Time frame");
  assert.equal(translateUiText("Limite financeiro"), "Spending limit");
  assert.equal(translateUiText("Valor utilizado"), "Amount used");
  assert.equal(translateUiText("Data de revisão"), "Review date");
  assert.equal(translateUiText("Limites por categoria"), "Category limits");
  assert.equal(translateUiText("Plano ou perfil"), "Plan or profile");
  assert.equal(translateUiText("Total planeado"), "Planned total");
  assert.equal(translateUiText("Total realizado"), "Actual total");
  assert.equal(translateUiText("Diferença"), "Difference");
  assert.equal(translateUiText("Resultado"), "Outcome");
});

test("translations preserve whitespace around labels", () => {
  assert.equal(translateUiText("  Novo registo  "), "  New entry  ");
  assert.equal(translateUiText("\nPeríodo\n"), "\nTime frame\n");
});

test("dynamic and common workspace descriptions are translated", () => {
  assert.equal(translateUiText("Comparação de alternativas"), "Compare your options");
  assert.equal(translateUiText("Fluxo financeiro · últimos 6 meses"), "Cash flow · last 6 months");
  assert.equal(translateUiText("Stock e reposição"), "Stock and restocking");
});

test("unknown text is left intact rather than mistranslated", () => {
  assert.equal(translateUiText("Some user-entered note"), "Some user-entered note");
});
