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

const WEEK_NUMBER_OPTIONS = Object.freeze(
  Array.from({ length: 5 }, (_, index) => {
    const value = index + 1;
    return [String(value), "Semana " + value];
  })
);

export function nameOptionsFrom(records, property = "name") {
  const names = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    const name = String(record?.[property] ?? "").trim();
    if (!name) continue;
    const identity = name.toLocaleLowerCase("en-CA");
    if (!names.has(identity)) names.set(identity, name);
  }
  return [...names.values()]
    .sort((left, right) => left.localeCompare(right, "en-CA"))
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

  if (key === "parent" && Array.isArray(context.parentOptions) && context.parentOptions.length) {
    return { ...field, type: "select", options: context.parentOptions };
  }

  if (CATEGORY_KEYS.has(key) && currentType === "text") {
    return { ...field, type: "category" };
  }

  if (key === "minimumQuantity" || /nível mínimo/i.test(label)) {
    const discreteUnit = context.hasUnit && DISCRETE_UNIT_KEYS.has(String(context.unitValue ?? ""));
    return {
      ...field,
      type: "number",
      min: field.min ?? 0,
      step: discreteUnit ? 1 : "any"
    };
  }

  if (key === "quantity" || /quantidade disponível/i.test(label)) {
    const discreteUnit = context.hasUnit && DISCRETE_UNIT_KEYS.has(String(context.unitValue ?? ""));
    const measuredUnit = context.hasUnit && !discreteUnit;
    return {
      ...field,
      type: "number",
      ...(discreteUnit ? { min: field.min ?? 1, step: 1 } :
        measuredUnit ? { min: field.min ?? 0.001, step: "any" } : {})
    };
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
    return { ...field, type: "number", min: field.min ?? 0, max: field.max ?? 1440, step: 1 };
  }

  if (key === "installments") {
    return { ...field, type: "number", min: field.min ?? 1, max: field.max ?? 60, step: 1 };
  }

  if (["advanceDays", "noticeDays"].includes(key)) {
    return { ...field, type: "number", min: field.min ?? 0, step: 1 };
  }

  if (["horizonMonths", "monthsCoverage"].includes(key)) {
    return { ...field, type: "number", min: field.min ?? 1, max: field.max ?? 600, step: 1 };
  }

  if (key === "durationMonths") {
    return { ...field, type: "number", min: field.min ?? 1, max: field.max ?? 600 };
  }

  return field;
}
