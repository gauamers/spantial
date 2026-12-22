function decimalToCents(value) {
  const match = String(value).trim().match(/^([+-]?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i);
  if (!match) throw new TypeError("Valor monetário inválido.");
  const sign = match[1] === "-" ? -1n : 1n;
  const whole = BigInt(match[2]);
  const fraction = match[3] ?? "";
  const exponent = Number(match[4] ?? 0);
  if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 100) throw new RangeError("Precisão monetária fora do limite.");
  const digits = BigInt((String(whole) + fraction) || "0");
  const scale = fraction.length - exponent - 2;
  let cents;
  if (scale <= 0) cents = digits * (10n ** BigInt(-scale));
  else {
    const divisor = 10n ** BigInt(scale);
    const quotient = digits / divisor;
    const remainder = digits % divisor;
    cents = quotient + (remainder * 2n >= divisor ? 1n : 0n);
  }
  const result = sign * cents;
  if (result > BigInt(Number.MAX_SAFE_INTEGER) || result < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new RangeError("O valor monetário excede o limite seguro.");
  }
  return Number(result);
}

function normaliseBrazilianInput(value) {
  let raw = String(value).trim().replace(/R\$/i, "").replace(/\s/g, "");
  if (!raw) throw new TypeError("Valor monetário inválido.");
  const negative = raw.startsWith("-");
  if (negative) raw = raw.slice(1);
  if (raw.includes(",")) {
    if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(raw)) {
      throw new TypeError("Use um valor válido, como 150,00 ou 1.234,56.");
    }
    raw = raw.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(raw)) {
    raw = raw.replace(/\./g, "");
  } else if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) {
    throw new TypeError("Use até duas casas decimais, como 150,00.");
  }
  return (negative ? "-" : "") + raw;
}

export function toCents(value) {
  if (typeof value === "number" && !Number.isFinite(value)) throw new TypeError("Valor monetário inválido.");
  if (typeof value !== "number" && typeof value !== "string") throw new TypeError("Valor monetário inválido.");
  const decimal = typeof value === "number" ? String(value) : normaliseBrazilianInput(value);
  return decimalToCents(decimal);
}

export function fromCents(cents) {
  if (!Number.isSafeInteger(cents)) throw new TypeError("Centavos precisam ser um inteiro seguro.");
  return cents / 100;
}

export function formatMoney(cents, currency = "BRL", locale = "en-CA") {
  if (!Number.isSafeInteger(cents)) throw new TypeError("Saldo monetário inválido.");
  const parts = new Intl.NumberFormat(locale, { style: "currency", currency }).formatToParts(cents / 100);
  return parts.map((part, index) => (
    part.type === "currency" && parts[index + 1]?.type !== "literal"
      ? part.value + " "
      : part.value
  )).join("");
}

export function assertSafeIntegerCents(cents) {
  if (!Number.isSafeInteger(cents)) throw new RangeError("O saldo deve ser um inteiro seguro em centavos.");
  return cents;
}

export function assertCents(cents) {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new RangeError("O valor deve ser um inteiro não negativo em centavos.");
  return cents;
}
