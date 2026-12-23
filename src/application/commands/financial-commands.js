import { createTransaction } from "../../domain/core/ledger.js";
import { createIncomeOccurrence } from "../../domain/planning/income.js";
import { createCommitment } from "../../domain/planning/commitments.js";

function assertProfileAccount(state, accountId, label = "Conta") {
  const account = state.accounts.find(item => item.id === accountId);
  if (!account) throw new Error(label + " inexistente.");
  const currency = state.settings?.currency ?? "BRL";
  if (account.currency && account.currency !== currency) {
    throw new Error(label + " pertence a outro perfil monetário.");
  }
  return account;
}
function uniqueById(items, item) {
  if (items.some(existing => existing.id === item.id)) throw new Error("Este identificador já existe; operação duplicada bloqueada.");
  return [...items, item];
}
export function recordTransaction(state, input) {
  const transaction = createTransaction(input);
  assertProfileAccount(state, transaction.accountId, "Conta de origem");
  if (transaction.type === "transfer") assertProfileAccount(state, transaction.destinationAccountId, "Conta de destino");
  return { ...state, transactions: uniqueById(state.transactions, transaction), metadata: { ...state.metadata, updatedAt: new Date().toISOString() }, result: transaction };
}
export function recordIncomeOccurrence(state, input) {
  if (!state.incomeSources.some(source => source.id === input.sourceId)) throw new Error("Fonte de renda inexistente.");
  const occurrence = createIncomeOccurrence(input);
  return { ...state, incomeOccurrences: uniqueById(state.incomeOccurrences, occurrence), metadata: { ...state.metadata, updatedAt: new Date().toISOString() }, result: occurrence };
}
export function confirmIncomeOccurrence(state, occurrenceId, { accountId, date, description } = {}) {
  const occurrence = state.incomeOccurrences.find(item => item.id === occurrenceId);
  if (!occurrence) throw new Error("Ocorrência de renda não encontrada.");
  if (occurrence.status === "received" || occurrence.transactionId) throw new Error("Esta ocorrência já foi confirmada; não será criada outra entrada.");
  assertProfileAccount(state, accountId, "Conta de recebimento");
  const transaction = createTransaction({ type: "income", status: "confirmed", amountCents: occurrence.amountCents, date, accountId, description: description ?? "Recebimento de renda", sourceId: occurrence.sourceId, incomeOccurrenceId: occurrence.id, id: `income-${occurrence.id}` });
  if (state.transactions.some(item => item.id === transaction.id)) throw new Error("Recebimento já existe no livro.");
  return {
    ...state,
    transactions: [...state.transactions, transaction],
    incomeOccurrences: state.incomeOccurrences.map(item => item.id === occurrenceId ? { ...item, status: "received", transactionId: transaction.id, receivedAt: new Date().toISOString() } : item),
    metadata: { ...state.metadata, updatedAt: new Date().toISOString() },
    result: transaction
  };
}
export function recordCommitment(state, input) {
  const commitment = createCommitment(input);
  if (commitment.accountId) assertProfileAccount(state, commitment.accountId, "Conta do compromisso");
  return { ...state, commitments: uniqueById(state.commitments, commitment), metadata: { ...state.metadata, updatedAt: new Date().toISOString() }, result: commitment };
}
export function payCommitment(state, commitmentId, { accountId, date } = {}) {
  const commitment = state.commitments.find(item => item.id === commitmentId);
  if (!commitment) throw new Error("Compromisso não encontrado.");
  if (commitment.status === "paid" || commitment.transactionId) throw new Error("Este compromisso já foi pago; pagamento duplicado bloqueado.");
  assertProfileAccount(state, accountId, "Conta de pagamento");
  const transaction = createTransaction({ id: `commitment-${commitment.id}`, type: "expense", status: "confirmed", amountCents: commitment.amountCents, date, accountId, description: commitment.name, categoryId: commitment.categoryId, commitmentId: commitment.id });
  if (state.transactions.some(item => item.id === transaction.id)) throw new Error("Pagamento já existe no livro.");
  return {
    ...state,
    transactions: [...state.transactions, transaction],
    commitments: state.commitments.map(item => item.id === commitmentId ? { ...item, status: "paid", transactionId: transaction.id, paidAt: new Date().toISOString() } : item),
    metadata: { ...state.metadata, updatedAt: new Date().toISOString() },
    result: transaction
  };
}
