import test from "node:test";
import assert from "node:assert/strict";
import { normalizeFieldValue, normalizeFormData, validateFieldDefinitions } from "../src/app/forms/field-contracts.js";

const toCents = value => Math.round(Number(value) * 100);

test("field definitions reject duplicate identifiers and unsupported types", () => {
  assert.throws(() => validateFieldDefinitions([
    { key: "amount", label: "Valor", type: "money" },
    { key: "amount", label: "Outro valor", type: "money" }
  ]), /duplicada/);
  assert.throws(() => validateFieldDefinitions([
    { key: "mystery", label: "Desconhecido", type: "magic" }
  ]), /não suportado/);
});

test("select and multiselect definitions require distinct, usable options", () => {
  assert.throws(() => validateFieldDefinitions([
    { key: "kind", label: "Tipo", type: "select" }
  ]), /opções definidas/);
  assert.throws(() => validateFieldDefinitions([
    { key: "kind", label: "Tipo", type: "select", options: [["a", "A"], ["a", "Outro A"]] }
  ]), /duplicada/);
});

test("normalization preserves zero-valued optional money and rejects required zero", () => {
  assert.equal(normalizeFieldValue({ key: "value", label: "Valor", type: "money" }, "", { toCents }), 0);
  assert.throws(() => normalizeFieldValue({ key: "value", label: "Valor", type: "money", required: true }, "0", { toCents }), /obrigatório/);
});

test("numeric values remain finite and can legitimately be zero or negative when allowed", () => {
  assert.equal(normalizeFieldValue({ key: "rate", label: "Taxa", type: "number", required: true }, "0"), 0);
  assert.equal(normalizeFieldValue({ key: "adjustment", label: "Ajuste", type: "number" }, "-2.5"), -2.5);
  assert.throws(() => normalizeFieldValue({ key: "rate", label: "Taxa", type: "number" }, "NaN"), /número válido/);
});

test("date, month and time fields reject impossible values", () => {
  assert.throws(() => normalizeFieldValue({ key: "date", label: "Data", type: "date" }, "2026-02-30"), /data válida/);
  assert.throws(() => normalizeFieldValue({ key: "month", label: "Mês", type: "month" }, "2026-13"), /mês válido/);
  assert.throws(() => normalizeFieldValue({ key: "time", label: "Hora", type: "time" }, "25:61"), /horário válido/);
  assert.equal(normalizeFieldValue({ key: "date", label: "Data", type: "date" }, "2026-12-20"), "2026-12-20");
});

test("select values are constrained while unchanged legacy values remain editable", () => {
  const field = { key: "status", label: "Estado", type: "select", options: [["active", "Activo"]] };
  assert.throws(() => normalizeFieldValue(field, "unknown"), /opções disponíveis/);
  assert.equal(normalizeFieldValue(field, "legacy", { existingValue: "legacy" }), "legacy");
});

test("multiselect rejects unknown and duplicate values while retaining unchanged legacy selections", () => {
  const field = { key: "tags", label: "Classificações", type: "multiselect", options: [["one", "Um"], ["two", "Dois"]] };
  assert.deepEqual(normalizeFieldValue(field, ["one", "two"]), ["one", "two"]);
  assert.throws(() => normalizeFieldValue(field, ["one", "one"]), /repetidas/);
  assert.throws(() => normalizeFieldValue(field, ["other"]), /desconhecida/);
  assert.deepEqual(normalizeFieldValue(field, ["legacy"], { existingValue: ["legacy"] }), ["legacy"]);
});

test("form normalization maps each field once and retains checkbox false", () => {
  const fields = [
    { key: "name", label: "Nome", type: "text", required: true },
    { key: "active", label: "Activo", type: "checkbox" },
    { key: "budget", label: "Orçamento", type: "money" }
  ];
  assert.deepEqual(normalizeFormData(fields, { name: " Projeto ", active: false, budget: "12.34" }, { toCents }), {
    name: "Projeto", active: false, budget: 1234
  });
});
