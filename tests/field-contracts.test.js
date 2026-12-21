import test from "node:test";
import assert from "node:assert/strict";
import { normalizeFieldValue, normalizeFormData, validateFieldDefinitions } from "../src/app/forms/field-contracts.js";
import { WORKSPACE_PANELS } from "../src/app/workspace-panels.js";
import { MEASUREMENT_UNIT_OPTIONS, QUANTITY_OPTIONS, nameOptionsFrom, resolveFieldControl } from "../src/app/forms/field-catalogs.js";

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

test("single-choice select definitions require distinct, usable options", () => {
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

test("multi-select definitions are rejected so operational choices remain singular", () => {
  assert.throws(() => validateFieldDefinitions([
    { key: "tags", label: "Classificações", type: "multiselect", options: [["one", "Um"], ["two", "Dois"]] }
  ]), /não suportado/);
});

test("freeform observation and notes fields are rejected", () => {
  assert.throws(() => validateFieldDefinitions([
    { key: "observations", label: "Observações", type: "textarea" }
  ]), /observações não são suportados/);
  assert.throws(() => validateFieldDefinitions([
    { key: "notes", label: "Contexto", type: "textarea" }
  ]), /observações não são suportados/);
  assert.throws(() => validateFieldDefinitions([
    { key: "notes", label: "Observações", type: "text" }
  ]), /observações não são suportados/);
  assert.doesNotThrow(() => validateFieldDefinitions([
    { key: "observationsCount", label: "Quantidade de observações", type: "number" }
  ]));
});

test("every module form definition passes the shared field contract", () => {
  assert.equal(Object.keys(WORKSPACE_PANELS).length, 15);
  for (const [moduleId, panels] of Object.entries(WORKSPACE_PANELS)) {
    for (const panel of panels) {
      assert.doesNotThrow(
        () => validateFieldDefinitions(panel.fields),
        moduleId + " / " + panel.collection
      );
    }
  }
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


test("shared unit fields always use the canonical measurement catalogue", () => {
  const resolved = resolveFieldControl({ key: "unit", label: "Unidade", type: "text" });
  assert.equal(resolved.type, "select");
  assert.deepEqual(resolved.options, MEASUREMENT_UNIT_OPTIONS);
  assert.ok(MEASUREMENT_UNIT_OPTIONS.some(([value]) => value === "mg"));
  assert.ok(MEASUREMENT_UNIT_OPTIONS.some(([value]) => value === "ml"));
  assert.ok(MEASUREMENT_UNIT_OPTIONS.some(([value]) => value === "kg"));
  assert.throws(() => normalizeFieldValue(resolved, "litros"), /opções disponíveis/);
});

test("small product quantities are selected from a bounded set and remain numeric", () => {
  const resolved = resolveFieldControl({ key: "quantity", label: "Quantidade", type: "number" });
  assert.equal(resolved.type, "quantity");
  assert.deepEqual(resolved.options, QUANTITY_OPTIONS);
  assert.equal(QUANTITY_OPTIONS.length, 50);
  assert.equal(normalizeFieldValue(resolved, "12"), 12);
  assert.equal(normalizeFieldValue(resolved, "50"), 50);
  assert.throws(() => normalizeFieldValue(resolved, "51"), /quantidade disponível/);
  assert.throws(() => normalizeFieldValue(resolved, "2.5"), /quantidade inteira/);
});

test("bounded day, usefulness and installment fields become fixed selectors", () => {
  assert.equal(resolveFieldControl({ key: "closingDay", label: "Dia de fechamento", type: "number" }).type, "quantity");
  assert.equal(resolveFieldControl({ key: "dueDay", label: "Dia de vencimento", type: "number" }).options.length, 31);
  assert.equal(resolveFieldControl({ key: "usefulness", label: "Utilidade (1 a 5)", type: "number" }).options.length, 5);
  assert.equal(resolveFieldControl({ key: "installments", label: "Número de parcelas", type: "number" }).type, "quantity");
  const weeklyHours = resolveFieldControl({ key: "hoursPerWeek", label: "Horas por semana", type: "number" });
  assert.equal(weeklyHours.type, "number");
  assert.equal(weeklyHours.min, 0);
  assert.equal(weeklyHours.max, 168);
  assert.equal(resolveFieldControl({ key: "horizonMonths", label: "Horizonte (meses)", type: "number" }).options.length, 5);
  assert.equal(resolveFieldControl({ key: "monthsCoverage", label: "Meses de cobertura", type: "number" }).options.length, 8);
  const duration = resolveFieldControl({ key: "durationMonths", label: "Duração (meses)", type: "number" });
  assert.equal(duration.type, "number");
  assert.equal(duration.min, 1);
  assert.equal(duration.max, 600);
});

test("category and parent fields are selector-backed and reject new freeform values", () => {
  const field = resolveFieldControl({ key: "category", label: "Categoria", type: "text" });
  assert.equal(field.type, "category");
  assert.throws(() => normalizeFieldValue(field, "categoria inventada", {
    transactionCategories: [["food", "Alimentação"]]
  }), /opções disponíveis/);
  assert.equal(normalizeFieldValue(field, "food", {
    transactionCategories: [["food", "Alimentação"]]
  }), "food");
});


test("week number and predefined break duration use finite numeric selectors", () => {
  assert.equal(normalizeFieldValue(resolveFieldControl({
    key: "weekNumber", label: "Semana do mês", type: "number"
  }), "5"), 5);
  assert.equal(normalizeFieldValue(resolveFieldControl({
    key: "breakMinutes", label: "Intervalo em minutos", type: "number"
  }), "30"), 30);
  assert.throws(() => normalizeFieldValue(resolveFieldControl({
    key: "breakMinutes", label: "Intervalo em minutos", type: "number"
  }), "27"), /quantidade disponível/);
});


test("discrete stock units use count selectors while mass and volume retain fractional inputs", () => {
  const quantity = { key: "quantity", label: "Quantidade disponível", type: "number" };
  const unit = { key: "unit", label: "Unidade", type: "text" };
  assert.equal(resolveFieldControl(quantity, { hasUnit: true, unitValue: "unit" }).type, "quantity");
  assert.equal(resolveFieldControl(quantity, { hasUnit: true, unitValue: "pack" }).type, "quantity");
  assert.equal(resolveFieldControl(quantity, { hasUnit: true, unitValue: "kg" }).type, "number");

  assert.equal(normalizeFormData([quantity, unit], { quantity: "12", unit: "unit" }, { toCents }).quantity, 12);
  assert.equal(normalizeFormData([quantity, unit], { quantity: "1.25", unit: "kg" }, { toCents }).quantity, 1.25);
  assert.throws(() => normalizeFormData([quantity, unit], { quantity: "1.25", unit: "unit" }, { toCents }), /quantidade inteira/);
});


test("subcategory parent values are selected from the saved category catalogue", () => {
  const parent = resolveFieldControl(
    { key: "parent", label: "Categoria superior", type: "text" },
    { parentOptions: [["home", "Casa"], ["food", "Alimentação"]] }
  );
  assert.equal(parent.type, "select");
  assert.deepEqual(parent.options, [["home", "Casa"], ["food", "Alimentação"]]);
  assert.equal(normalizeFieldValue(
    { key: "parent", label: "Categoria superior", type: "text" },
    "food",
    { parentOptions: [["home", "Casa"], ["food", "Alimentação"]] }
  ), "food");
  assert.throws(() => normalizeFieldValue(
    { key: "parent", label: "Categoria superior", type: "text" },
    "livre",
    { parentOptions: [["home", "Casa"], ["food", "Alimentação"]] }
  ), /opções disponíveis/);
});


test("stock minimum accepts zero while ordinary item quantity starts at one", () => {
  const minimum = resolveFieldControl({ key: "minimumQuantity", label: "Nível mínimo", type: "number" });
  const quantity = resolveFieldControl({ key: "quantity", label: "Quantidade", type: "number" });
  assert.equal(normalizeFieldValue(minimum, "0"), 0);
  assert.equal(normalizeFieldValue(minimum, "50"), 50);
  assert.throws(() => normalizeFieldValue(minimum, "51"), /quantidade disponível/);
  assert.throws(() => normalizeFieldValue(quantity, "0"), /quantidade disponível/);
});


test("fractional measurement quantities enforce positive stock and non-negative minimums", () => {
  const quantity = resolveFieldControl(
    { key: "quantity", label: "Quantidade", type: "number" },
    { hasUnit: true, unitValue: "kg" }
  );
  const minimum = resolveFieldControl(
    { key: "minimumQuantity", label: "Nível mínimo", type: "number" },
    { hasUnit: true, unitValue: "kg" }
  );
  assert.equal(normalizeFieldValue(quantity, "1.25", { hasUnit: true, unitValue: "kg" }), 1.25);
  assert.throws(() => normalizeFieldValue(quantity, "-0.5", { hasUnit: true, unitValue: "kg" }), /abaixo do mínimo/);
  assert.equal(normalizeFieldValue(minimum, "0", { hasUnit: true, unitValue: "kg" }), 0);
  assert.throws(() => normalizeFieldValue(minimum, "-0.1", { hasUnit: true, unitValue: "kg" }), /abaixo do mínimo/);
});


test("shared form normalization keeps discrete unit quantities integer-only", () => {
  const fields = [
    { key: "quantity", label: "Quantidade", type: "number", required: true },
    { key: "unit", label: "Unidade", type: "text", required: true }
  ];
  assert.equal(normalizeFormData(fields, { quantity: "12", unit: "unit" }, { toCents }).quantity, 12);
  assert.throws(
    () => normalizeFormData(fields, { quantity: "1.5", unit: "unit" }, { toCents }),
    /quantidade inteira/
  );
  assert.equal(normalizeFormData(fields, { quantity: "1.5", unit: "kg" }, { toCents }).quantity, 1.5);
});


test("catalog-backed product and income-source fields become selectors only when their catalogues exist", () => {
  const productField = { key: "productName", label: "Produto", type: "text", required: true };
  const sourceField = { key: "source", label: "Fonte de rendimento", type: "text", required: true };
  assert.equal(resolveFieldControl(productField).type, "text");
  assert.equal(resolveFieldControl(sourceField).type, "text");

  const productOptions = [["Arroz", "Arroz"], ["Feijão", "Feijão"]];
  const incomeSourceOptions = [["Emprego", "Emprego"], ["Freelance", "Freelance"]];
  const product = resolveFieldControl(productField, { productOptions });
  const source = resolveFieldControl(sourceField, { incomeSourceOptions });
  assert.equal(product.type, "select");
  assert.deepEqual(product.options, productOptions);
  assert.equal(source.type, "select");
  assert.deepEqual(source.options, incomeSourceOptions);

  assert.equal(normalizeFormData([productField, sourceField], {
    productName: "Arroz",
    source: "Emprego"
  }, { productOptions, incomeSourceOptions, toCents }).productName, "Arroz");
  assert.throws(() => normalizeFormData([productField], {
    productName: "Produto inventado"
  }, { productOptions, toCents }), /opções disponíveis/);
  assert.throws(() => normalizeFormData([sourceField], {
    source: "Fonte inventada"
  }, { incomeSourceOptions, toCents }), /opções disponíveis/);
});

test("catalogue name options are unique, trimmed and sorted for stable selectors", () => {
  assert.deepEqual(nameOptionsFrom([
    { name: " Arroz " },
    { name: "arroz" },
    { name: "Feijão" },
    { name: "" },
    null
  ]), [["Arroz", "Arroz"], ["Feijão", "Feijão"]]);
});
