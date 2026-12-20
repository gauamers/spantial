const SUPPORTED_FIELD_TYPES = new Set([
  "text", "textarea", "money", "number", "date", "month", "time",
  "select", "multiselect", "checkbox", "category", "email", "tel", "url"
]);

function fieldError(field, message) {
  return new TypeError("Campo " + field.label + ": " + message);
}

export function validateFieldDefinitions(fields) {
  if (!Array.isArray(fields)) throw new TypeError("O formulário precisa de uma lista de campos.");
  const keys = new Set();
  for (const [index, field] of fields.entries()) {
    if (!field || typeof field !== "object" || Array.isArray(field)) {
      throw new TypeError("Definição de campo inválida na posição " + index + ".");
    }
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
    if (field.required != null && typeof field.required !== "boolean") {
      throw new TypeError("A propriedade obrigatória de " + field.key + " precisa ser booleana.");
    }
    if (["select", "multiselect"].includes(field.type) && !Array.isArray(field.options)) {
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

export function normalizeFieldValue(field, rawValue, options = {}) {
  const existingValue = options.existingValue;
  const toCents = options.toCents;
  const raw = rawValue ?? (field.type === "checkbox" ? false : field.type === "multiselect" ? [] : "");
  let value;

  switch (field.type ?? "text") {
    case "checkbox":
      if (typeof raw !== "boolean") throw fieldError(field, "estado inválido.");
      value = raw;
      break;
    case "multiselect": {
      if (!Array.isArray(raw)) throw fieldError(field, "seleccione uma lista de opções.");
      const selected = raw.map(String);
      if (new Set(selected).size !== selected.length) throw fieldError(field, "contém opções repetidas.");
      const allowed = new Set((field.options ?? []).map(option => String(option[0])));
      const legacy = Array.isArray(existingValue) && JSON.stringify([...existingValue].map(String).sort()) === JSON.stringify([...selected].sort());
      if (!legacy && selected.some(item => !allowed.has(item))) throw fieldError(field, "contém uma opção desconhecida.");
      value = selected;
      break;
    }
    case "select": {
      value = String(raw).trim();
      const allowed = new Set((field.options ?? []).map(option => String(option[0])));
      if (value && !allowed.has(value) && String(existingValue ?? "") !== value) {
        throw fieldError(field, "seleccione uma das opções disponíveis.");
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
  for (const field of fields) {
    result[field.key] = normalizeFieldValue(field, rawValues[field.key], {
      toCents: options.toCents,
      existingValue: options.existingRecord?.[field.key]
    });
  }
  return result;
}
