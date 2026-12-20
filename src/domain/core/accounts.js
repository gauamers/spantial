import { assertCents } from "./money.js";

const ACCOUNT_TYPES = new Set(["cash", "bank", "savings", "reserve", "credit", "investment", "other"]);
export function createAccount(input) {
  if (!input || typeof input.name !== "string" || !input.name.trim()) throw new TypeError("Nome da conta obrigatório.");
  const type = input.type ?? "other";
  if (!ACCOUNT_TYPES.has(type)) throw new TypeError("Tipo de conta inválido.");
  if (input.id != null && (typeof input.id !== "string" || !input.id.trim())) throw new TypeError("Identificador de conta inválido.");
  const openingBalanceCents = input.openingBalanceCents ?? 0;
  if (!Number.isSafeInteger(openingBalanceCents)) throw new TypeError("Saldo inicial deve ser informado em centavos inteiros.");
  return Object.freeze({
    id: input.id ?? crypto.randomUUID(),
    name: input.name.trim().slice(0, 80),
    type,
    openingBalanceCents,
    currency: input.currency ?? "BRL",
    archivedAt: input.archivedAt ?? null,
    createdAt: input.createdAt ?? new Date().toISOString()
  });
}
export function validateAccounts(accounts) {
  if (!Array.isArray(accounts)) throw new TypeError("A lista de contas é inválida.");
  const ids = new Set();
  for (const account of accounts) {
    if (!account || typeof account.id !== "string" || !account.id || ids.has(account.id)) throw new Error("Identificador de conta ausente ou duplicado.");
    if (typeof account.name !== "string" || !account.name.trim()) throw new Error("Nome de conta inválido.");
    if (!ACCOUNT_TYPES.has(account.type)) throw new Error("Tipo de conta desconhecido.");
    if (!Number.isSafeInteger(account.openingBalanceCents)) throw new Error("Saldo inicial inválido.");
    ids.add(account.id);
  }
  return true;
}
export function getAccount(accounts, accountId) {
  const account = accounts.find(item => item.id === accountId);
  if (!account) throw new Error(`Conta não encontrada: ${accountId}`);
  return account;
}
