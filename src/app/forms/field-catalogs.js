// Canonical choice lists for values that have a small, stable set of possibilities.
// Keep stored values machine-readable and labels human-readable.
export const MEASUREMENT_UNIT_OPTIONS = Object.freeze([
  ["unit", "Unidade"],
  ["mg", "Miligrama (mg)"],
  ["g", "Grama (g)"],
  ["kg", "Quilograma (kg)"],
  ["ml", "Mililitro (ml)"],
  ["l", "Litro (L)"],
  ["cm", "Centímetro (cm)"],
  ["m", "Metro (m)"],
  ["m2", "Metro quadrado (m²)"],
  ["m³", "Metro cúbico (m³)"],
  ["kwh", "Quilowatt-hora (kWh)"],
  ["pack", "Pacote"],
  ["box", "Caixa"],
  ["pair", "Par"],
  ["dozen", "Dúzia"],
  ["bottle", "Garrafa"],
  ["can", "Lata"],
  ["bag", "Saco"],
  ["roll", "Rolo"],
  ["sheet", "Folha"],
  ["portion", "Porção"],
  ["other", "Outra"]
]);

const MINIMUM_QUANTITY_OPTIONS = Object.freeze(
  Array.from({ length: 51 }, (_, value) => [String(value), String(value)])
);

export const QUANTITY_OPTIONS = Object.freeze(
  Array.from({ length: 50 }, (_, index) => {
    const value = index + 1;
    return [String(value), String(value)];
  })
);

const DAY_OPTIONS = Object.freeze(
  Array.from({ length: 31 }, (_, index) => {
    const value = index + 1;
    return [String(value), String(value)];
  })
);

const USEFULNESS_OPTIONS = Object.freeze(
  Array.from({ length: 5 }, (_, index) => {
    const value = index + 1;
    return [String(value), String(value)];
  })
);

const INSTALLMENT_OPTIONS = Object.freeze([
  ...Array.from({ length: 12 }, (_, index) => [String(index + 1), String(index + 1)]),
  ["15", "15"], ["18", "18"], ["24", "24"], ["30", "30"], ["36", "36"], ["48", "48"]
]);

const ADVANCE_DAY_OPTIONS = Object.freeze(
  [0, 1, 2, 3, 5, 7, 10, 14, 15, 21, 30, 45, 60, 90]
    .map(value => [String(value), value === 0 ? "No próprio dia" : value + (value === 1 ? " dia" : " dias")])
);

const WEEK_NUMBER_OPTIONS = Object.freeze(
  Array.from({ length: 5 }, (_, index) => {
    const value = index + 1;
    return [String(value), "Semana " + value];
  })
);

const BREAK_MINUTES_OPTIONS = Object.freeze(
  [0, 15, 30, 45, 60, 90, 120, 180, 240]
    .map(value => [String(value), value === 0 ? "Sem intervalo" : value + " min"])
);

const FORECAST_HORIZON_OPTIONS = Object.freeze(
  [3, 6, 12, 18, 24].map(value => [String(value), value + " meses"])
);

const MONTH_COVERAGE_OPTIONS = Object.freeze(
  [1, 2, 3, 6, 9, 12, 18, 24].map(value => [String(value), value + " meses"])
);

export function nameOptionsFrom(records, property = "name") {
  const names = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    const name = String(record?.[property] ?? "").trim();
    if (!name) continue;
    const identity = name.toLocaleLowerCase("pt-BR");
    if (!names.has(identity)) names.set(identity, name);
  }
  return [...names.values()]
    .sort((left, right) => left.localeCompare(right, "pt-BR"))
    .map(name => [name, name]);
}

const CATEGORY_KEYS = new Set(["category", "categoryId", "categoryName", "expenseCategory"]);
const DISCRETE_UNIT_KEYS = new Set(["unit", "un", "unid", "pcs", "piece", "pieces", "pack", "box", "pair", "dozen", "bottle", "can", "bag", "roll", "sheet", "portion"]);

export function resolveFieldControl(field, context = {}) {
  if (!field || typeof field !== "object" || Array.isArray(field)) return field;
  const key = String(field.key ?? "");
  const label = String(field.label ?? "");
  const currentType = field.type ?? "text";

  if (key === "unit") {
    return { ...field, type: "select", options: MEASUREMENT_UNIT_OPTIONS };
  }

  const dynamicCatalog = ["product", "productName"].includes(key)
    ? context.productOptions
    : ["source", "sourceName"].includes(key)
      ? context.incomeSourceOptions
      : null;
  if (Array.isArray(dynamicCatalog) && dynamicCatalog.length) {
    return { ...field, type: "select", options: dynamicCatalog };
  }

  if (key === "parent" && Array.isArray(context.parentOptions)) {
    return { ...field, type: "select", options: context.parentOptions };
  }

  if (CATEGORY_KEYS.has(key) && currentType === "text") {
    return { ...field, type: "category" };
  }

  if (key === "minimumQuantity" || /nível mínimo/i.test(label)) {
    if (!context.hasUnit || DISCRETE_UNIT_KEYS.has(String(context.unitValue ?? ""))) {
      return { ...field, type: "quantity", options: MINIMUM_QUANTITY_OPTIONS };
    }
    return { ...field, type: "number", min: field.min ?? 0 };
  }

  if (key === "quantity" || /quantidade disponível/i.test(label)) {
    if (!context.hasUnit || DISCRETE_UNIT_KEYS.has(String(context.unitValue ?? ""))) {
      return { ...field, type: "quantity", options: QUANTITY_OPTIONS };
    }
    return { ...field, type: "number", min: key === "minimumQuantity" || /nível mínimo/i.test(label) ? 0 : (field.min ?? 0.001) };
  }

  if (key === "usefulness" && /1\s*a\s*5/i.test(label)) {
    return { ...field, type: "quantity", options: USEFULNESS_OPTIONS };
  }

  if (["expectedDay", "closingDay", "dueDay"].includes(key)) {
    return { ...field, type: "quantity", options: DAY_OPTIONS };
  }

  if (key === "hoursPerWeek") {
    return { ...field, type: "number", min: field.min ?? 0, max: field.max ?? 168 };
  }

  if (key === "weekNumber") {
    return { ...field, type: "quantity", options: WEEK_NUMBER_OPTIONS };
  }

  if (key === "breakMinutes") {
    return { ...field, type: "quantity", options: BREAK_MINUTES_OPTIONS };
  }

  if (key === "installments") {
    return { ...field, type: "quantity", options: INSTALLMENT_OPTIONS };
  }

  if (["advanceDays", "noticeDays"].includes(key)) {
    return { ...field, type: "quantity", options: ADVANCE_DAY_OPTIONS };
  }

  if (key === "horizonMonths") {
    return { ...field, type: "quantity", options: FORECAST_HORIZON_OPTIONS };
  }

  if (key === "monthsCoverage") {
    return { ...field, type: "quantity", options: MONTH_COVERAGE_OPTIONS };
  }

  if (key === "durationMonths") {
    return { ...field, type: "number", min: field.min ?? 1, max: field.max ?? 600 };
  }

  return field;
}
