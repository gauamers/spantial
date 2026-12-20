import { calculateBalances, isISODate, isISOMonth, summarize } from "../core/ledger.js";
import { assertSafeIntegerCents } from "../core/money.js";

const sum = values => values.reduce((total, value) => assertSafeIntegerCents(total + value), 0);

function collectQualityIssues(transactions) {
  const issues = [];
  const seen = new Map();
  for (const tx of transactions) {
    if (!tx || !isISODate(tx.date) || !Number.isSafeInteger(tx.amountCents) || tx.amountCents <= 0) {
      issues.push({ code: "invalid_transaction", severity: "error", transactionId: tx?.id ?? null });
      continue;
    }
    const fingerprint = [
      tx.type, tx.date, tx.amountCents, tx.accountId ?? "",
      tx.destinationAccountId ?? "", String(tx.description ?? "").trim().toLocaleLowerCase("pt-BR")
    ].join("|");
    if (seen.has(fingerprint)) {
      issues.push({ code: "possible_duplicate", severity: "warning", transactionId: tx.id, relatedId: seen.get(fingerprint) });
    } else {
      seen.set(fingerprint, tx.id);
    }
  }
  return issues;
}

export function buildFinancialSnapshot(state, { asOf, month } = {}) {
  if (!state || !Array.isArray(state.accounts) || !Array.isArray(state.transactions)) {
    throw new TypeError("Estado financeiro incompleto: contas e livro são obrigatórios.");
  }
  if (!isISODate(asOf)) throw new TypeError("A data de referência da fotografia é inválida.");
  if (typeof month !== "string" || !/^\d{4}-\d{2}$/.test(month)) throw new TypeError("O mês de referência é inválido.");

  const confirmed = state.transactions.filter(tx => tx?.status === "confirmed");
  const balances = calculateBalances(state.accounts, confirmed, asOf);
  const monthly = summarize(confirmed, month);
  const monthRows = confirmed.filter(tx => isISODate(tx.date) && tx.date.slice(0, 7) === month);
  const transfersCents = sum(monthRows.filter(tx => tx.type === "transfer").map(tx => tx.amountCents));
  const expensesByCategory = new Map();
  for (const tx of monthRows) {
    if (tx.type !== "expense") continue;
    const key = tx.categoryId || "uncategorised";
    expensesByCategory.set(key, assertSafeIntegerCents((expensesByCategory.get(key) ?? 0) + tx.amountCents));
  }
  const pendingIncomeCents = sum((state.incomeOccurrences ?? state.pendingIncome ?? [])
    .filter(item => ["pending","forecast"].includes(item?.status) && isISODate(item.expectedDate ?? item.date))
    .map(item => Number.isSafeInteger(item.amountCents) && item.amountCents > 0 ? item.amountCents : 0));
  const commitments = (state.commitments ?? state.plannedPayments ?? []).filter(item =>
    item?.active !== false && !["paid","cancelled"].includes(item?.status) && isISODate(item.dueDate)
  );
  const openCommitmentCents = sum(commitments.map(item =>
    Number.isSafeInteger(item.amountCents) && item.amountCents > 0 ? item.amountCents : 0
  ));
  const totalBalanceCents = sum(Object.values(balances));
  const savingsRate = monthly.income > 0 ? monthly.net / monthly.income : null;

  return Object.freeze({
    asOf,
    month,
    balances: Object.freeze({ ...balances }),
    totalBalanceCents,
    monthly: Object.freeze({ ...monthly }),
    transfersCents,
    pendingIncomeCents,
    openCommitmentCents,
    openCommitmentCount: commitments.length,
    savingsRate,
    expensesByCategory: Object.freeze([...expensesByCategory.entries()]
      .map(([categoryId, amountCents]) => Object.freeze({ categoryId, amountCents }))
      .sort((a, b) => b.amountCents - a.amountCents)),
    qualityIssues: Object.freeze(collectQualityIssues(state.transactions).map(issue => Object.freeze(issue)))
  });
}
