import { resolveFieldControl } from "./field-catalogs.js";

const SUPPORTED_FIELD_TYPES = new Set([
  "text", "textarea", "money", "number", "quantity", "date", "month", "time",
  "select", "checkbox", "category", "email", "tel", "url"
]);

function fieldError(field, message) {
  return new TypeError("Campo " + field.label + ": " + message);
}

function fieldOptions(field, options = {}) {
  if (Array.isArray(field.options)) return field.options;
  if (field.type === "category") return options.transactionCategories ?? [];
  return [];
}

export function validateFieldDefinitions(fields) {
  if (!Array.isArray(fields)) throw new TypeError("O formulário precisa de uma lista de campos.");
  const keys = new Set();
  const context = { hasUnit: fields.some(field => field?.key === "unit"), parentOptions: [] };
  for (const [index, originalField] of fields.entries()) {
    if (!originalField || typeof originalField !== "object" || Array.isArray(originalField)) {
      throw new TypeError("Definição de campo inválida na posição " + index + ".");
    }
    const field = resolveFieldControl(originalField, context);
    if (typeof field.key !== "string" || !/^[A-Za-z][A-Za-z0-9_-]*$/.test(field.key)) {
      throw new TypeError("Chave inválida no campo da posição " + index + ".");
    }
    if (keys.has(field.key)) throw new TypeError("Chave de campo duplicada: " + field.key + ".");
    keys.add(field.key);
    if (typeof field.label !== "string" || !field.label.trim()) {
      throw new TypeError("O campo " + field.key + " precisa de um rótulo.");
    }
    if (!SUPPORTED_FIELD_TYPES.has(field.type ?? "text")) {
      throw new TypeError("Tipo de campo não suportado em " + field.key + ": " + field.type + ".");
    }
    if (["text", "textarea", "email", "tel", "url"].includes(field.type ?? "text") &&
        /(?:observaç(?:ão|ões)|observations?|notes?|anotaç(?:ão|ões))/i.test(field.label + " " + field.key)) {
      throw new TypeError("Campos livres de observações não são suportados: " + field.label + ".");
    }
    if (field.required != null && typeof field.required !== "boolean") {
      throw new TypeError("A propriedade obrigatória de " + field.key + " precisa ser booleana.");
    }
    if (["select", "quantity"].includes(field.type) && !Array.isArray(field.options)) {
      throw new TypeError("O campo " + field.label + " precisa de opções definidas.");
    }
    if (Array.isArray(field.options)) {
      const values = new Set();
      for (const [optionIndex, option] of field.options.entries()) {
        if (!Array.isArray(option) || option.length < 2 ||
            option[0] == null || String(option[0]).trim() === "" ||
            option[1] == null || String(option[1]).trim() === "") {
          throw new TypeError("Opção " + (optionIndex + 1) + " inválida em " + field.label + ".");
        }
        const value = String(option[0]);
        if (values.has(value)) throw new TypeError("Opção duplicada em " + field.label + ": " + value + ".");
        values.add(value);
      }
    }
    if (field.defaultValue !== undefined && field.type === "checkbox" &&
        typeof field.defaultValue !== "boolean") {
      throw new TypeError("O valor padrão de " + field.label + " precisa ser booleano.");
    }
  }
  return fields;
}

function validISODate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isEmpty(value) {
  return value === "" || value === null || value === undefined ||
    (Array.isArray(value) && value.length === 0);
}

export function normalizeFieldValue(originalField, rawValue, options = {}) {
  const field = resolveFieldControl(originalField, options);
  const existingValue = options.existingValue;
  const toCents = options.toCents;
  const raw = rawValue ?? (field.type === "checkbox" ? false : "");
  let value;

  switch (field.type ?? "text") {
    case "checkbox":
      if (raw !== true && raw !== false && raw !== "true" && raw !== "false") throw fieldError(field, "estado inválido.");
      value = raw === true || raw === "true";
      break;
    case "select":
    case "category": {
      value = String(raw).trim();
      const configuredOptions = fieldOptions(field, options);
      const allowed = new Set(configuredOptions.map(option => String(option[0])));
      if (value && configuredOptions.length && !allowed.has(value) &&
          String(existingValue ?? "") !== value) {
        throw fieldError(field, "seleccione uma das opções disponíveis.");
      }
      break;
    }
    case "quantity": {
      if (String(raw).trim() === "") {
        value = null;
        break;
      }
      value = Number(raw);
      if (!Number.isInteger(value)) throw fieldError(field, "seleccione uma quantidade inteira.");
      const allowed = new Set((field.options ?? []).map(option => Number(option[0])));
      if (allowed.size && !allowed.has(value) && Number(existingValue) !== value) {
        throw fieldError(field, "seleccione uma quantidade disponível.");
      }
      break;
    }
    case "money":
      if (String(raw).trim() === "") value = 0;
      else {
        if (typeof toCents !== "function") throw new TypeError("O conversor monetário não foi fornecido.");
        value = toCents(raw);
      }
      break;
    case "number":
      value = String(raw).trim() === "" ? null : Number(raw);
      if (value !== null && !Number.isFinite(value)) throw fieldError(field, "precisa conter um número válido.");
      if (value !== null && field.step === 1 && !Number.isInteger(value)) {
        throw fieldError(field, "precisa ser um número inteiro.");
      }
      break;
    case "date":
      value = String(raw).trim();
      if (value && !validISODate(value)) throw fieldError(field, "informe uma data válida.");
      break;
    case "month":
      value = String(raw).trim();
      if (value && !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) throw fieldError(field, "informe um mês válido.");
      break;
    case "time":
      value = String(raw).trim();
      if (value && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw fieldError(field, "informe um horário válido.");
      break;
    default:
      value = String(raw).trim();
  }

  if (field.required && (isEmpty(value) || (field.type === "money" && value <= 0))) {
    throw fieldError(field, "preenchimento obrigatório.");
  }
  if (typeof value === "number") {
    if (Number.isFinite(field.min) && value < field.min) throw fieldError(field, "o valor está abaixo do mínimo permitido.");
    if (Number.isFinite(field.max) && value > field.max) throw fieldError(field, "o valor ultrapassa o máximo permitido.");
  }
  return value;
}

export function normalizeFormData(fields, rawValues, options = {}) {
  validateFieldDefinitions(fields);
  const result = {};
  const context = { ...options, hasUnit: fields.some(field => field?.key === "unit"), unitValue: rawValues.unit };
  for (const field of fields) {
    const resolved = resolveFieldControl(field, context);
    result[field.key] = normalizeFieldValue(resolved, rawValues[field.key], {
      toCents: options.toCents,
      transactionCategories: options.transactionCategories,
      parentOptions: options.parentOptions,
      hasUnit: context.hasUnit,
      unitValue: context.unitValue,
      existingValue: options.existingRecord?.[field.key]
    });
  }
  return result;
}
