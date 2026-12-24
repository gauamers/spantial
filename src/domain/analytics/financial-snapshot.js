import { calculateBalances, isISODate, isISOMonth, summarize, selectFinancialProfileLedger } from "../core/ledger.js";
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
      tx.destinationAccountId ?? "", String(tx.description ?? "").trim().toLocaleLowerCase("en-CA")
    ].join("|");
    if (seen.has(fingerprint)) {
      issues.push({ code: "possible_duplicate", severity: "warning", transactionId: tx.id, relatedId: seen.get(fingerprint) });
    } else {
      seen.set(fingerprint, tx.id);
    }
  }
  return issues;
}

function collectRelationshipIssues(state) {
  const issues = [];
  const accounts = new Map((state.accounts ?? []).map(item => [item.id, item]));
  const transactions = new Map((state.transactions ?? []).map(item => [item.id, item]));
  if (state.settings?.currency) {
    for (const account of state.accounts ?? []) {
      if (account?.currency && account.currency !== state.settings.currency) {
        issues.push({ code: "account-currency-mismatch", severity: "error", entityId: account.id ?? null, relatedId: account.currency });
      }
    }
  }
  const collections = {
    sourceId: state.incomeSources,
    incomeOccurrenceId: state.incomeOccurrences,
    commitmentId: state.commitments,
    recurrenceRuleId: state.recurrenceRules,
    subscriptionId: state.financialWorkspace?.subscriptions,
    utilityBillId: state.financialWorkspace?.utilityBills,
    cardId: state.creditCards,
    goalId: state.goals,
    projectId: state.projects,
    assetId: state.assets,
    stockProductId: state.financialWorkspace?.marketProducts
  };
  const codes = {
    sourceId: "missing-income-source",
    incomeOccurrenceId: "missing-income-occurrence",
    commitmentId: "missing-commitment",
    recurrenceRuleId: "missing-recurrence-rule",
    subscriptionId: "missing-subscription",
    utilityBillId: "missing-utility-bill",
    cardId: "missing-credit-card",
    goalId: "missing-goal",
    projectId: "missing-project",
    assetId: "missing-asset",
    stockProductId: "missing-stock-product"
  };

  for (const tx of state.transactions ?? []) {
    if (!tx || tx.status === "cancelled") continue;
    const account = accounts.get(tx.accountId);
    if (!account) {
      issues.push({ code: "missing-transaction-account", severity: "error", transactionId: tx.id ?? null, relatedId: tx.accountId ?? null });
    }
    if (tx.type === "transfer" && !accounts.has(tx.destinationAccountId)) {
      issues.push({ code: "missing-transfer-destination", severity: "error", transactionId: tx.id ?? null, relatedId: tx.destinationAccountId ?? null });
    }
    for (const [field, collection] of Object.entries(collections)) {
      if (!tx[field]) continue;
      const records = Array.isArray(collection) ? collection : [];
      if (!records.some(item => item?.id === tx[field])) {
        issues.push({ code: codes[field], severity: "warning", transactionId: tx.id ?? null, relatedId: tx[field] });
      }
    }
    for (const field of ["reversesTransactionId", "replacesTransactionId"]) {
      if (tx[field] && !transactions.has(tx[field])) {
        issues.push({ code: "missing-related-transaction", severity: "warning", transactionId: tx.id ?? null, relatedId: tx[field], relation: field });
      }
    }
  }

  for (const occurrence of state.incomeOccurrences ?? []) {
    if (occurrence?.sourceId && !(state.incomeSources ?? []).some(item => item.id === occurrence.sourceId)) {
      issues.push({ code: "orphan-income-occurrence-source", severity: "error", entityId: occurrence.id ?? null, relatedId: occurrence.sourceId });
    }
    if (occurrence?.transactionId && !transactions.has(occurrence.transactionId)) {
      issues.push({ code: "missing-income-occurrence-transaction", severity: "warning", entityId: occurrence.id ?? null, relatedId: occurrence.transactionId });
    }
  }
  for (const card of state.creditCards ?? []) {
    const account = accounts.get(card.accountId);
    if (!account || account.type !== "credit") {
      issues.push({ code: "invalid-credit-card-account", severity: "error", entityId: card.id ?? null, relatedId: card.accountId ?? null });
    }
  }
  const accountLinks = [
    [state.incomeSources, "accountId", "missing-income-source-account"],
    [state.commitments, "accountId", "missing-commitment-account"],
    [state.financialWorkspace?.subscriptions, "accountId", "missing-subscription-account"],
    [state.financialWorkspace?.utilityBills, "accountId", "missing-utility-bill-account"]
  ];
  for (const [records, field, code] of accountLinks) {
    for (const record of records ?? []) {
      if (record?.[field] && !accounts.has(record[field])) {
        issues.push({ code, severity: "error", entityId: record.id ?? null, relatedId: record[field] });
      }
    }
  }
  for (const rule of state.recurrenceRules ?? []) {
    if (rule?.accountId && !accounts.has(rule.accountId)) {
      issues.push({ code: "missing-recurrence-account", severity: "error", entityId: rule.id ?? null, relatedId: rule.accountId });
    }
  }
  for (const [records, field, expectedType, code] of [
    [state.goals, "reserveAccountId", "reserve", "invalid-goal-reserve-account"],
    [state.protectionPlans, "reserveAccountId", "reserve", "invalid-protection-reserve-account"]
  ]) {
    for (const record of records ?? []) {
      if (!record?.[field]) continue;
      const account = accounts.get(record[field]);
      if (!account || account.type !== expectedType) {
        issues.push({ code, severity: "error", entityId: record.id ?? null, relatedId: record[field] });
      }
    }
  }
  for (const commitment of state.commitments ?? []) {
    if (commitment?.transactionId && !transactions.has(commitment.transactionId)) {
      issues.push({ code: "missing-commitment-transaction", severity: "warning", entityId: commitment.id ?? null, relatedId: commitment.transactionId });
    }
  }
  return issues;
}

export function buildFinancialSnapshot(state, { asOf, month } = {}) {
  if (!state || !Array.isArray(state.accounts) || !Array.isArray(state.transactions)) {
    throw new TypeError("Estado financeiro incompleto: contas e livro são obrigatórios.");
  }
  if (!isISODate(asOf)) throw new TypeError("A data de referência da fotografia é inválida.");
  if (!isISOMonth(month)) throw new TypeError("O mês de referência é inválido.");

  const profileLedger = selectFinancialProfileLedger(state);
  const confirmed = profileLedger.transactions.filter(tx => tx?.status === "confirmed" && isISODate(tx.date) && tx.date <= asOf);
  const balances = calculateBalances(profileLedger.accounts, confirmed, asOf);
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
    qualityIssues: Object.freeze([
      ...collectQualityIssues(state.transactions),
      ...collectRelationshipIssues(state)
    ].map(issue => Object.freeze(issue)))
  });
}
