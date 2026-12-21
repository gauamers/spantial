import test from "node:test";
import assert from "node:assert/strict";
import {
  exampleForField,
  WRITING_ARM_TIMEOUT_MS,
  WRITING_IDLE_TIMEOUT_MS
} from "../src/app/forms/field-examples.js";

test("examples are selected by semantic field labels", () => {
  assert.equal(exampleForField("Nome da conta", { type: "text" }), "Ex.: Conta principal");
  assert.equal(exampleForField("Descrição", { type: "text" }), "Ex.: Compra de supermercado");
  assert.equal(exampleForField("Empresa", { type: "text" }), "Ex.: Mercado Central");
  assert.equal(exampleForField("Cargo", { type: "text" }), "Ex.: Operador de caixa");
});

test("examples respect native input types", () => {
  assert.equal(exampleForField("Contacto", { type: "email" }), "Ex.: nome@exemplo.com");
  assert.equal(exampleForField("Telefone", { type: "tel" }), "Ex.: (84) 99999-9999");
  assert.equal(exampleForField("Site", { type: "url" }), "Ex.: https://exemplo.com");
  assert.equal(exampleForField("Campo livre", { type: "search" }), "Pesquisar...");
});

test("numeric examples reflect the field meaning", () => {
  assert.equal(exampleForField("Taxa de juros", { type: "number" }), "Ex.: 5");
  assert.equal(exampleForField("Quantidade", { type: "number" }), "Ex.: 2");
  assert.equal(exampleForField("Ano", { type: "number" }), "Ex.: 2026");
  assert.equal(exampleForField("Valor", { type: "number" }), "Ex.: 150");
});

test("accented labels are normalized before matching", () => {
  assert.equal(exampleForField("Observações", { type: "text" }), "Ex.: informe um exemplo");
  assert.equal(exampleForField("Endereço", { type: "text" }), "Ex.: Rua das Flores, 120");
  assert.equal(exampleForField("Referência", { type: "text" }), "Ex.: Dezembro de 2026");
});

test("unknown fields receive a neutral, explicit example", () => {
  assert.equal(exampleForField("Campo personalizado", { type: "text" }), "Ex.: informe um exemplo");
});

test("writing guard timing has an explicit, bounded contract", () => {
  assert.equal(WRITING_ARM_TIMEOUT_MS, 3000);
  assert.equal(WRITING_IDLE_TIMEOUT_MS, 20000);
  assert.ok(WRITING_ARM_TIMEOUT_MS < WRITING_IDLE_TIMEOUT_MS);
});
