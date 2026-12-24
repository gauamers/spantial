import { assertCents, assertSafeIntegerCents } from "./money.js";
const TYPES = new Set(["income", "expense", "transfer"]);
const STATUSES = new Set(["pending", "confirmed", "cancelled"]);
const PAYMENT_METHODS = new Set(["cash","debit","credit","pix","bank-transfer","boleto","automatic-debit","wallet","other"]);
export function isPaymentMethod(value) { return value == null || PAYMENT_METHODS.has(value); }

export function isISODate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isISOMonth(value) {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function currentLocalISODate(now = new Date()) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError("Data local de referência inválida.");
  }
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function addSafeCents(left, right) {
  return assertSafeIntegerCents(left + right);
}

export function createTransaction(input) {
  if (!input || !TYPES.has(input.type)) throw new TypeError("Tipo de movimentação inválido.");
  if (!STATUSES.has(input.status ?? "confirmed")) throw new TypeError("Estado da movimentação inválido.");
  const amount = assertCents(input.amountCents);
  if (amount === 0) throw new RangeError("A movimentação precisa ser maior que zero.");
  if (!isISODate(input.date)) throw new TypeError("Data inválida.");
  if (typeof input.accountId !== "string" || !input.accountId.trim()) throw new TypeError("Conta de origem obrigatória.");
  if (input.type === "transfer" && (typeof input.destinationAccountId !== "string" || !input.destinationAccountId.trim() || input.destinationAccountId === input.accountId)) {
    throw new TypeError("Transferência exige duas contas diferentes.");
  }
  if (input.type !== "transfer" && input.destinationAccountId) throw new TypeError("Destino só é permitido em transferências.");
  if (!isPaymentMethod(input.paymentMethod ?? null)) throw new TypeError("Meio de pagamento inválido.");
  return Object.freeze({
    id: input.id ?? crypto.randomUUID(),
    type: input.type,
    status: input.status ?? "confirmed",
    amountCents: amount,
    date: input.date,
    accountId: input.accountId,
    destinationAccountId: input.destinationAccountId ?? null,
    description: String(input.description ?? "").trim().slice(0, 180),
    categoryId: input.categoryId ?? null,
    paymentMethod: input.paymentMethod ?? null,
    sourceId: input.sourceId ?? null,
    incomeOccurrenceId: input.incomeOccurrenceId ?? null,
    subscriptionId: input.subscriptionId ?? null,
    subscriptionCycleDate: input.subscriptionCycleDate ?? null,
    commitmentId: input.commitmentId ?? null,
    cardId: input.cardId ?? null,
    cardPayment: input.cardPayment === true,
    goalId: input.goalId ?? null,
    recurrenceRuleId: input.recurrenceRuleId ?? null,
    shoppingItemId: input.shoppingItemId ?? null,
    projectId: input.projectId ?? null,
    assetId: input.assetId ?? null,
    installmentPlanId: input.installmentPlanId ?? null,
    installmentNumber: input.installmentNumber ?? null,
    installmentCount: input.installmentCount ?? null,
    stockProductId: input.stockProductId ?? null,
    utilityBillId: input.utilityBillId ?? null,
    statementCycleId: input.statementCycleId ?? null,
    cardFinanceCharge: input.cardFinanceCharge === true,
    reversesTransactionId: input.reversesTransactionId ?? null,
    replacesTransactionId: input.replacesTransactionId ?? null,
    editReason: input.editReason ?? null,
    batchId: input.batchId ?? null,
    batchAllocations: Array.isArray(input.batchAllocations) ? input.batchAllocations : [],
    createdAt: input.createdAt ?? new Date().toISOString()
  });
}

export function selectFinancialProfileLedger(state) {
  if (!state || !Array.isArray(state.accounts) || !Array.isArray(state.transactions)) {
    throw new TypeError("A profile ledger requires accounts and transactions.");
  }
  const currency = String(state.settings?.currency ?? "BRL").toUpperCase();
  const accounts = state.accounts.filter(account => !account.currency || account.currency === currency);
  const accountIds = new Set(accounts.map(account => account.id));
  const transactions = state.transactions.filter(tx =>
    accountIds.has(tx?.accountId) &&
    (tx?.type !== "transfer" || accountIds.has(tx?.destinationAccountId))
  );
  return Object.freeze({
    currency,
    accounts: Object.freeze(accounts),
    transactions: Object.freeze(transactions),
    excludedAccountIds: Object.freeze(state.accounts.filter(account => !accountIds.has(account.id)).map(account => account.id)),
    excludedTransactionIds: Object.freeze(state.transactions.filter(tx => !transactions.includes(tx)).map(tx => tx?.id ?? null))
  });
}

export function calculateBalances(accounts, transactions, asOf = currentLocalISODate()) {
  if (!Array.isArray(accounts) || !Array.isArray(transactions)) throw new TypeError("Contas e movimentações precisam ser listas.");
  if (!isISODate(asOf)) throw new TypeError("Data de referência inválida.");
  const balances = Object.fromEntries(accounts.map(account => [account.id, assertSafeIntegerCents(account.openingBalanceCents ?? 0)]));
  for (const tx of transactions) {
    if (tx.status !== "confirmed" || !isISODate(tx.date) || tx.date > asOf || !TYPES.has(tx.type)) continue;
    if (!Number.isSafeInteger(tx.amountCents) || tx.amountCents <= 0 || !Object.hasOwn(balances, tx.accountId)) continue;
    if (tx.type === "income") balances[tx.accountId] = addSafeCents(balances[tx.accountId], tx.amountCents);
    if (tx.type === "expense") balances[tx.accountId] = addSafeCents(balances[tx.accountId], -tx.amountCents);
    if (tx.type === "transfer") {
      if (!Object.hasOwn(balances, tx.destinationAccountId) || tx.destinationAccountId === tx.accountId) continue;
      balances[tx.accountId] = addSafeCents(balances[tx.accountId], -tx.amountCents);
      balances[tx.destinationAccountId] = addSafeCents(balances[tx.destinationAccountId], tx.amountCents);
    }
  }
  return balances;
}

export function summarize(transactions, month) {
  if (!isISOMonth(month)) throw new TypeError("Mês de referência inválido.");
  const totals = transactions.reduce((sum, tx) => {
    if (tx.status !== "confirmed" || !isISODate(tx.date) || tx.date.slice(0, 7) !== month) return sum;
    if (tx.type === "income") sum.income = addSafeCents(sum.income, tx.amountCents);
    if (tx.type === "expense") sum.expense = addSafeCents(sum.expense, tx.amountCents);
    return sum;
  }, { income: 0, expense: 0, net: 0 });
  totals.net = assertSafeIntegerCents(totals.income - totals.expense);
  return totals;
}
