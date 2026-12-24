import { createTransaction, isISODate, currentLocalISODate, calculateBalances, selectFinancialProfileLedger } from "../core/ledger.js";
import { assertSafeIntegerCents } from "../core/money.js";
import { appendAudit } from "../core/financial-state.js";

const DAY = 86400000;
const iso = date => date.toISOString().slice(0, 10);
const parse = value => new Date(value + "T00:00:00.000Z");
const cents = value => Number.isSafeInteger(value) && value > 0;
const uid = () => crypto.randomUUID();

function recurrenceDate(rule, index) {
  const start = parse(rule.startDate);
  if (rule.frequency === "daily") return iso(new Date(start.getTime() + index * DAY));
  if (rule.frequency === "weekly") return iso(new Date(start.getTime() + index * 7 * DAY));
  if (rule.frequency === "biweekly") return iso(new Date(start.getTime() + index * 14 * DAY));
  const months = rule.frequency === "bimonthly" ? index * 2 :
    rule.frequency === "quarterly" ? index * 3 :
    rule.frequency === "semiannual" ? index * 6 :
    rule.frequency === "annual" ? index * 12 : index;
  const targetMonth = start.getUTCMonth() + months;
  const year = start.getUTCFullYear() + Math.floor(targetMonth / 12);
  const month = ((targetMonth % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(year, month, Math.min(start.getUTCDate(), lastDay))));
}

export function listDueRecurrenceDates(rule, throughDate, existingTransactions = []) {
  if (!isISODate(throughDate)) throw new TypeError("Data limite inválida.");
  if (!rule?.active || !isISODate(rule.startDate)) return [];
  if (!["daily", "weekly", "biweekly", "monthly", "quarterly", "annual"].includes(rule.frequency)) {
    throw new TypeError("Frequência de recorrência inválida.");
  }
  const existing = new Set(existingTransactions
    .filter(tx => tx.recurrenceRuleId === rule.id)
    .map(tx => tx.date));
  const dates = [];
  for (let index = 0; index < 1200; index++) {
    const date = recurrenceDate(rule, index);
    if (date > throughDate || (rule.endDate && date > rule.endDate)) break;
    if (date >= rule.startDate && !existing.has(date)) dates.push(date);
  }
  return dates;
}

export function generateAllDueRecurrences(state, throughDate) {
  if (!isISODate(throughDate)) throw new TypeError("Data limite inválida.");
  const generated = [];
  const rules = state.recurrenceRules ?? [];
  for (const rule of rules) {
    if (!state.accounts.some(account => account.id === rule.accountId)) {
      throw new Error("A recorrência " + rule.name + " aponta para uma conta inexistente.");
    }
    for (const date of listDueRecurrenceDates(rule, throughDate, state.transactions)) {
      const transaction = createTransaction({
        id: "recurrence-" + rule.id + "-" + date,
        type: rule.type === "income" ? "income" : "expense",
        status: "pending",
        amountCents: rule.amountCents,
        date,
        accountId: rule.accountId,
        description: rule.name,
        categoryId: rule.categoryId ?? null,
        recurrenceRuleId: rule.id
      });
      generated.push(transaction);
    }
  }
  if (!generated.length) return { ...state, result: { generated: 0, transactions: [] } };
  const next = appendAudit({
    ...state,
    transactions: [...state.transactions, ...generated],
    recurrenceRules: rules.map(rule => {
      const dates = generated.filter(tx => tx.recurrenceRuleId === rule.id).map(tx => tx.date);
      return dates.length ? { ...rule, lastGeneratedDate: dates.sort().at(-1) } : rule;
    })
  }, "recurrences-generated-through-date", "recurrenceRules", "all", {
    throughDate, generated: generated.length, transactionIds: generated.map(tx => tx.id)
  });
  return { ...next, result: { generated: generated.length, transactions: generated } };
}

export function createInstallmentPlan(state, {
  cardId, description, totalCents, installmentCount, monthlyInterestPercent = 0,
  firstDueDate, id = uid()
}) {
  const card = state.creditCards.find(item => item.id === cardId && item.active !== false);
  if (!card) throw new Error("Cartão activo não encontrado.");
  if (!cents(totalCents)) throw new RangeError("O valor total deve ser positivo em centavos.");
  if (!Number.isInteger(installmentCount) || installmentCount < 2 || installmentCount > 60) {
    throw new RangeError("O parcelamento deve ter entre 2 e 60 parcelas.");
  }
  if (!Number.isFinite(monthlyInterestPercent) || monthlyInterestPercent < 0 || monthlyInterestPercent > 100) {
    throw new RangeError("A taxa mensal deve estar entre 0% e 100%.");
  }
  if (!isISODate(firstDueDate)) throw new TypeError("Data da primeira parcela inválida.");
  const planDescription = String(description ?? "").trim();
  if (!planDescription) throw new TypeError("Descrição do parcelamento obrigatória.");
  if (typeof id !== "string" || !id.trim()) throw new TypeError("Identificador do parcelamento inválido.");
  const plans = state.financialWorkspace?.purchasePlans ?? [];
  if (plans.some(plan => plan.id === id) || state.transactions.some(tx => tx.id === "installment-" + id + "-1")) {
    throw new Error("Já existe um parcelamento com este identificador.");
  }
  const totalWithInterest = assertSafeIntegerCents(Math.round(totalCents * (1 + monthlyInterestPercent / 100 * installmentCount)));
  const base = Math.floor(totalWithInterest / installmentCount);
  let remainder = totalWithInterest - base * installmentCount;
  const start = parse(firstDueDate);
  const transactions = [];
  for (let index = 0; index < installmentCount; index++) {
    const monthIndex = start.getUTCMonth() + index;
    const year = start.getUTCFullYear() + Math.floor(monthIndex / 12);
    const month = ((monthIndex % 12) + 12) % 12;
    const day = Math.min(start.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
    const dueDate = iso(new Date(Date.UTC(year, month, day)));
    const amountCents = base + (remainder-- > 0 ? 1 : 0);
    transactions.push(createTransaction({
      id: "installment-" + id + "-" + (index + 1),
      type: "expense", status: "pending", amountCents, date: dueDate,
      accountId: card.accountId, description: planDescription + " (" + (index + 1) + "/" + installmentCount + ")",
      cardId, installmentPlanId: id, installmentNumber: index + 1, installmentCount
    }));
  }
  const sumCardExpenses = predicate => state.transactions
    .filter(tx => tx.cardId === cardId && tx.type === "expense" && predicate(tx))
    .reduce((sum, tx) => assertSafeIntegerCents(sum + tx.amountCents), 0);
  const confirmedPurchases = sumCardExpenses(tx => tx.status === "confirmed");
  const confirmedPayments = state.transactions
    .filter(tx => tx.cardId === cardId && tx.cardPayment === true && tx.status === "confirmed")
    .reduce((sum, tx) => assertSafeIntegerCents(sum + tx.amountCents), 0);
  const pendingReservations = sumCardExpenses(tx => tx.status === "pending");
  const alreadyCommitted = BigInt(Math.max(0, confirmedPurchases - confirmedPayments)) + BigInt(pendingReservations);
  const availableLimit = BigInt(card.limitCents) - alreadyCommitted;
  if (BigInt(totalWithInterest) > (availableLimit > 0n ? availableLimit : 0n)) {
    throw new Error("O parcelamento ultrapassa o limite disponível do cartão.");
  }
  const plan = {
    id, cardId, description: planDescription, principalCents: totalCents,
    monthlyInterestPercent, installmentCount, totalCents: totalWithInterest,
    installmentCents: base, firstDueDate, transactionIds: transactions.map(tx => tx.id),
    createdAt: new Date().toISOString()
  };
  return appendAudit({
    ...state,
    transactions: [...state.transactions, ...transactions],
    financialWorkspace: {
      ...state.financialWorkspace,
      purchasePlans: [...(state.financialWorkspace.purchasePlans ?? []), plan]
    }
  }, "card-installment-plan-created", "purchasePlans", id, {
    principalCents: totalCents, totalCents: totalWithInterest, installmentCount
  });
}

export function stockPosition(productStock, productId) {
  const rows = productStock.filter(item => item.productId === productId);
  const quantity = rows.reduce((sum, item) => sum + Number(item.quantityDelta ?? item.quantity ?? 0), 0);
  const latest = rows.filter(item => item.minimumQuantity != null).at(-1);
  const minimumQuantity = Number(latest?.minimumQuantity ?? 0);
  return {
    quantity,
    minimumQuantity,
    needsRestock: quantity <= minimumQuantity,
    unit: latest?.unit ?? rows.at(-1)?.unit ?? null
  };
}

export function recordStockMovement(state, {
  productId, productName, quantity, movement = "purchase", minimumQuantity = 0,
  unit, date, unitPriceCents = null, store = "", accountId = null
}) {
  if (!String(productId ?? "").trim() || !String(productName ?? "").trim()) throw new TypeError("Produto obrigatório.");
  if (!Number.isFinite(quantity) || quantity <= 0) throw new RangeError("Quantidade inválida.");
  if (!isISODate(date)) throw new TypeError("Data do movimento inválida.");
  if (!["purchase", "consumption", "adjustment"].includes(movement)) throw new TypeError("Tipo de movimento de stock inválido.");
  if (!Number.isFinite(minimumQuantity) || minimumQuantity < 0) throw new RangeError("Stock mínimo inválido.");
  const workspace = state.financialWorkspace;
  const current = stockPosition(workspace.productStock, productId).quantity;
  const delta = movement === "consumption" ? -quantity : quantity;
  if (current + delta < 0) throw new Error("O movimento deixaria o stock negativo.");
  let transactions = state.transactions;
  let transactionId = null;
  let priceHistory = workspace.priceHistory;
  if (movement === "purchase") {
    if (!cents(unitPriceCents)) throw new RangeError("Informe o preço unitário em centavos.");
    const paymentAccount = state.accounts.find(account => account.id === accountId);
    if (!paymentAccount || (paymentAccount.currency && paymentAccount.currency !== (state.settings?.currency ?? "BRL"))) {
      throw new Error("Conta de pagamento inexistente ou pertencente a outro perfil monetário.");
    }
    const amountCents = Math.round(quantity * unitPriceCents);
    if (!cents(amountCents)) throw new RangeError("Valor total da compra inválido.");
    transactionId = "stock-purchase-" + uid();
    transactions = [...transactions, createTransaction({
      id: transactionId, type: "expense", status: "confirmed", amountCents, date, accountId,
      description: "Abastecimento: " + productName, categoryId: "shopping", stockProductId: productId
    })];
    priceHistory = [...priceHistory, {
      id: uid(), productId, productName, observedAt: date, priceCents: unitPriceCents,
      quantity, unit: unit ?? null, store: String(store ?? ""), transactionId
    }];
  }
  const movementRecord = {
    id: uid(), productId, productName, quantityDelta: delta, movement,
    minimumQuantity, unit: unit ?? null, date, unitPriceCents, store: String(store ?? ""),
    transactionId, createdAt: new Date().toISOString()
  };
  return appendAudit({
    ...state, transactions,
    financialWorkspace: {
      ...workspace,
      productStock: [...workspace.productStock, movementRecord],
      priceHistory
    }
  }, "stock-movement-recorded", "productStock", movementRecord.id, {
    productId, quantityDelta: delta, transactionId
  });
}

function addCalendarDays(date, days) {
  return iso(new Date(parse(date).getTime() + days * DAY));
}
function monthDate(year, monthIndex, day) {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(year, monthIndex, Math.min(day, lastDay))));
}
function monthKeysFrom(asOf, months) {
  const [year, month] = asOf.split("-").map(Number);
  return Array.from({ length: months }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 + index + 1, 1));
    return iso(date).slice(0, 7);
  });
}
function monthEnd(month) {
  const [year, number] = month.split("-").map(Number);
  return iso(new Date(Date.UTC(year, number, 0)));
}
function forecastEventKey(event) {
  const identity = event.id ?? event.sourceId;
  if (identity) return [event.source ?? "scheduled", identity, event.type, event.date].join("|");
  return [
    event.type, event.effectiveDate, event.amountCents,
    event.accountId ?? "", event.categoryId ?? "",
    String(event.label ?? "").trim().toLocaleLowerCase("en-CA")
  ].join("|");
}
export function forecastCashFlow(state, {
  months = 6, incomePercent = 0, expensePercent = 0,
  referenceIncomeCents = null, asOf = currentLocalISODate()
} = {}) {
  if (!Number.isInteger(months) || months < 1 || months > 36) {
    throw new RangeError("Horizonte deve ter entre 1 e 36 meses.");
  }
  if (![incomePercent, expensePercent].every(value => Number.isFinite(value) && value >= -100 && value <= 500)) {
    throw new RangeError("Variações devem estar entre -100% e 500%.");
  }
  if (!isISODate(asOf)) throw new TypeError("Data de referência da previsão inválida.");
  if (!state || !Array.isArray(state.accounts) || !Array.isArray(state.transactions)) {
    throw new TypeError("A previsão exige contas e movimentações válidas.");
  }
  const { accounts, transactions } = selectFinancialProfileLedger(state);
  if (referenceIncomeCents !== null && (!Number.isSafeInteger(referenceIncomeCents) || referenceIncomeCents < 0)) {
    throw new RangeError("Rendimento de referência inválido.");
  }

  const [referenceYear, referenceMonth] = asOf.split("-").map(Number);
  const projectionMonths = monthKeysFrom(asOf, months);
  const projectionEnd = monthEnd(projectionMonths.at(-1));
  const periods = [];
  for (let offset = 11; offset >= 0; offset--) {
    const date = new Date(Date.UTC(referenceYear, referenceMonth - 1 - offset, 1));
    periods.push(iso(date).slice(0, 7));
  }

  const supportedRuleFrequencies = ["daily", "weekly", "biweekly", "monthly", "bimonthly", "quarterly", "semiannual", "annual"];
  const supportedIncomeFrequencies = ["weekly", "biweekly", "monthly", "bimonthly", "quarterly", "semiannual", "annual"];
  const activeRules = (state.recurrenceRules ?? []).filter(rule =>
    rule?.active !== false && isISODate(rule.startDate) &&
    Number.isSafeInteger(rule.amountCents) && rule.amountCents > 0 &&
    supportedRuleFrequencies.includes(rule.frequency)
  );
  const activeSources = (state.incomeSources ?? []).filter(source => source?.active !== false);
  const activeSubscriptions = (state.financialWorkspace?.subscriptions ?? []).filter(item =>
    item?.status === "active" && isISODate(item.renewalDate) &&
    Number.isSafeInteger(item.amountCents) && item.amountCents > 0 &&
    ["weekly", "monthly", "quarterly", "annual"].includes(item.frequency)
  );
  const activeCommitments = (state.commitments ?? []).filter(item =>
    item?.active !== false && ["open", "scheduled", "deferred"].includes(item.status)
  );
  const recurringRuleIds = new Set(activeRules.map(rule => rule.id));
  const recurringSourceIds = new Set(activeSources
    .filter(source => {
      if (!supportedIncomeFrequencies.includes(source.frequency) ||
          !Number.isSafeInteger(source.expectedAmountCents) || source.expectedAmountCents <= 0) return false;
      if (source.frequency === "monthly" && Number.isInteger(source.expectedDay) && source.expectedDay >= 1 && source.expectedDay <= 31) return true;
      return transactions.some(tx =>
        tx?.status === "confirmed" && tx.type === "income" && tx.sourceId === source.id &&
        isISODate(tx.date) && tx.date <= asOf
      );
    })
    .map(source => source.id));
  const recurringCommitmentIds = new Set(activeCommitments
    .filter(item => isISODate(item.dueDate) && Number.isSafeInteger(item.amountCents) &&
      item.amountCents > 0 && !["once", "irregular"].includes(item.frequency) &&
      ["weekly", "monthly", "quarterly", "annual"].includes(item.frequency))
    .map(item => item.id));

  const confirmed = transactions.filter(tx =>
    tx?.status === "confirmed" &&
    (tx.type === "income" || tx.type === "expense") &&
    isISODate(tx.date) &&
    tx.date <= asOf &&
    Number.isSafeInteger(tx.amountCents) &&
    tx.amountCents >= 0
  );
  const sumMonth = (rows, month, type) => rows
    .filter(tx => tx.type === type && tx.date.startsWith(month))
    .reduce((sum, tx) => assertSafeIntegerCents(sum + tx.amountCents), 0);
  const history = periods.map(month => ({
    month,
    incomeCents: sumMonth(confirmed, month, "income"),
    expenseCents: sumMonth(confirmed, month, "expense")
  }));

  // Recurring flows linked to a source, rule, or commitment are projected from
  // their own schedule below, not counted again in the historical run rate.
  const baselineTransactions = confirmed.filter(tx => !(
    (tx.recurrenceRuleId && recurringRuleIds.has(tx.recurrenceRuleId)) ||
    (tx.sourceId && recurringSourceIds.has(tx.sourceId)) ||
    (tx.subscriptionId && activeSubscriptions.some(subscription => subscription.id === tx.subscriptionId)) ||
    (tx.commitmentId && recurringCommitmentIds.has(tx.commitmentId))
  ));
  const baselineHistory = periods.map(month => ({
    month,
    incomeCents: sumMonth(baselineTransactions, month, "income"),
    expenseCents: sumMonth(baselineTransactions, month, "expense"),
    utilityBillExpenseCents: sumMonth(
      baselineTransactions.filter(tx => tx.utilityBillId),
      month,
      "expense"
    )
  }));
  const completedMonths = baselineHistory.filter(row => row.month < asOf.slice(0, 7)).slice(-6);
  const completedMonthsWithData = completedMonths.filter(row => row.incomeCents > 0 || row.expenseCents > 0);
  const recent = completedMonthsWithData.length
    ? completedMonths
    : baselineHistory.slice(-6);
  const populated = recent.filter(row => row.incomeCents > 0 || row.expenseCents > 0);
  const avg = key => recent.length
    ? recent.reduce((sum, row) => assertSafeIntegerCents(sum + row[key]), 0) / recent.length
    : 0;
  const historicalIncomeCents = avg("incomeCents");
  const incomeBasis = historicalIncomeCents > 0
    ? "history"
    : referenceIncomeCents > 0 ? "profile" : "history";
  const averageIncomeCents = incomeBasis === "profile" ? referenceIncomeCents : historicalIncomeCents;
  const averageExpenseCents = avg("expenseCents");
  const averageUtilityBillExpenseCents = avg("utilityBillExpenseCents");

  const balances = Object.values(calculateBalances(accounts, transactions, asOf));
  const openingProjection = balances.reduce((sum, value) => assertSafeIntegerCents(sum + value), 0);
  const adjustedIncome = assertSafeIntegerCents(Math.round(averageIncomeCents * (1 + incomePercent / 100)));
  const adjustedExpense = assertSafeIntegerCents(Math.round(averageExpenseCents * (1 + expensePercent / 100)));

  const scheduledEvents = [];
  const scheduledKeys = new Set();
  const representedRuleDates = new Set(transactions
    .filter(tx => tx?.status !== "cancelled" && tx?.recurrenceRuleId && isISODate(tx.date))
    .map(tx => tx.recurrenceRuleId + "|" + tx.date));
  const representedCommitments = new Set(transactions
    .filter(tx => tx?.status !== "cancelled" && tx?.commitmentId)
    .map(tx => tx.commitmentId));
  const representedSourceMonths = new Set(transactions
    .filter(tx => tx?.status !== "cancelled" && tx?.sourceId && isISODate(tx.date))
    .map(tx => tx.sourceId + "|" + tx.date.slice(0, 7)));
  const occurrenceSourceDates = new Set((state.incomeOccurrences ?? [])
    .filter(item => item?.status === "forecast" || item?.status === "pending")
    .filter(item => isISODate(item.expectedDate))
    .map(item => item.sourceId + "|" + item.expectedDate));
  const occurrenceSourceMonths = new Set((state.incomeOccurrences ?? [])
    .filter(item => item?.status === "forecast" || item?.status === "pending")
    .filter(item => isISODate(item.expectedDate))
    .map(item => item.sourceId + "|" + item.expectedDate.slice(0, 7)));
  const representedSourceDates = new Set(transactions
    .filter(tx => tx?.status !== "cancelled" && tx?.sourceId && isISODate(tx.date))
    .map(tx => tx.sourceId + "|" + tx.date));

  const pushEvent = (input, { overdue = false } = {}) => {
    if (!["income", "expense"].includes(input.type)) return false;
    if (input.accountId && !accounts.some(account => account.id === input.accountId)) return false;
    if (!isISODate(input.date) || !Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) return false;
    if (input.date > projectionEnd) return false;
    const effectiveDate = input.date <= asOf ? addCalendarDays(asOf, 1) : input.date;
    const event = {
      id: input.id ?? null,
      type: input.type,
      date: input.date,
      effectiveDate,
      amountCents: input.amountCents,
      label: String(input.label ?? input.name ?? "Scheduled entry"),
      source: input.source,
      sourceId: input.sourceId ?? null,
      accountId: input.accountId ?? null,
      categoryId: input.categoryId ?? null,
      overdue: Boolean(overdue || input.date <= asOf)
    };
    const key = forecastEventKey(event);
    if (scheduledKeys.has(key)) return false;
    scheduledKeys.add(key);
    scheduledEvents.push(event);
    return true;
  };

  // Manually scheduled ledger entries are the most authoritative source.
  for (const tx of transactions) {
    if (tx?.status !== "pending" || !["income", "expense"].includes(tx.type) || !isISODate(tx.date)) continue;
    pushEvent({
      id: tx.id, type: tx.type, date: tx.date, amountCents: tx.amountCents,
      label: tx.description || "Pending ledger entry", source: "pending-transaction",
      accountId: tx.accountId, categoryId: tx.categoryId
    });
  }

  // Individual expected receipts override an inferred schedule for that source
  // in the same month, so a manually adjusted amount is never counted twice.
  for (const occurrence of state.incomeOccurrences ?? []) {
    if (!["forecast", "pending"].includes(occurrence?.status) || occurrence.transactionId) continue;
    if (!isISODate(occurrence.expectedDate)) continue;
    const source = activeSources.find(item => item.id === occurrence.sourceId);
    const date = occurrence.expectedDate <= asOf ? addCalendarDays(asOf, 1) : occurrence.expectedDate;
    pushEvent({
      id: occurrence.id, type: "income", date, amountCents: occurrence.amountCents,
      label: source?.name || "Expected income", source: "income-occurrence",
      sourceId: occurrence.sourceId, accountId: source?.accountId ?? null
    }, { overdue: occurrence.expectedDate <= asOf });
  }

  // Active recurring rules contribute dated flows. Existing pending ledger
  // occurrences are recognised above and suppress their generated counterpart.
  for (const rule of activeRules) {
    if (!isISODate(rule.startDate) || !Number.isSafeInteger(rule.amountCents) || rule.amountCents <= 0) continue;
    if (!supportedRuleFrequencies.includes(rule.frequency)) continue;
    const linkedDates = transactions
      .filter(tx => tx?.status !== "cancelled" && tx?.recurrenceRuleId === rule.id && isISODate(tx.date))
      .map(tx => tx.date);
    const lastKnownDate = [rule.lastGeneratedDate, ...linkedDates]
      .filter(isISODate).sort().at(-1) ?? null;
    for (let index = 0; index < 1200; index++) {
      const date = recurrenceDate(rule, index);
      if (date > projectionEnd || (rule.endDate && date > rule.endDate)) break;
      if (representedRuleDates.has(rule.id + "|" + date)) continue;
      const event = {
        id: "forecast-rule-" + rule.id + "-" + date,
        type: rule.type === "income" ? "income" : "expense",
        date, amountCents: rule.amountCents, label: rule.name,
        source: "recurrence-rule", accountId: rule.accountId, categoryId: rule.categoryId
      };
      if (date <= asOf) {
        if (!lastKnownDate || date > lastKnownDate) pushEvent(event, { overdue: true });
        continue;
      }
      pushEvent(event);
    }
  }

  const representedSubscriptionCycles = new Set(transactions
    .filter(tx => tx?.status !== "cancelled" && tx?.subscriptionId && isISODate(tx.subscriptionCycleDate))
    .map(tx => tx.subscriptionId + "|" + tx.subscriptionCycleDate));
  for (const subscription of activeSubscriptions) {
    const rule = {
      id: subscription.id,
      startDate: subscription.renewalDate,
      frequency: subscription.frequency
    };
    for (let index = 0; index < 1200; index++) {
      const date = recurrenceDate(rule, index);
      if (date > projectionEnd) break;
      if (representedSubscriptionCycles.has(subscription.id + "|" + date)) continue;
      pushEvent({
        id: "forecast-subscription-" + subscription.id + "-" + date,
        type: "expense",
        date,
        amountCents: subscription.amountCents,
        label: subscription.name,
        source: "subscription",
        sourceId: subscription.id,
        categoryId: "subscriptions"
      }, { overdue: date <= asOf });
    }
  }

  // Open commitments are not yet ledger transactions. Project their remaining
  // scheduled amount, carrying overdue obligations into the next available day.
  for (const item of activeCommitments) {
    if (item.transactionId || representedCommitments.has(item.id) || !isISODate(item.dueDate)) continue;
    const frequency = item.frequency ?? "once";
    if (!["once", "irregular", "weekly", "monthly", "quarterly", "annual"].includes(frequency)) continue;
    if (!Number.isSafeInteger(item.amountCents) || item.amountCents <= 0) continue;
    if (item.dueDate <= asOf) {
      pushEvent({
        id: "forecast-commitment-" + item.id,
        type: "expense",
        date: item.dueDate,
        amountCents: item.amountCents,
        label: item.name,
        source: "commitment",
        accountId: item.accountId,
        categoryId: item.categoryId
      }, { overdue: true });
      continue;
    }
    const rule = { id: item.id, startDate: item.dueDate, frequency };
    for (let index = 0; index < 1200; index++) {
      const date = frequency === "once" || frequency === "irregular"
        ? (index === 0 ? item.dueDate : projectionEnd + "x")
        : recurrenceDate(rule, index);
      if (date > projectionEnd) break;
      pushEvent({
        id: "forecast-commitment-" + item.id + "-" + date,
        type: "expense",
        date,
        amountCents: item.amountCents,
        label: item.name,
        source: "commitment",
        accountId: item.accountId,
        categoryId: item.categoryId
      });
      if (frequency === "once" || frequency === "irregular") break;
    }
  }

  // Household bills expose the unpaid amount separately from the payment
  // entries. Forecast only the residual after recorded and pending payments.
  for (const bill of state.financialWorkspace?.utilityBills ?? []) {
    if (!bill || bill.status === "paid" || bill.status === "rolled-over" || bill.rolledOverTo) continue;
    if (!isISODate(bill.dueDate)) continue;
    const totalCents = bill.actualAmountCents ?? bill.amountCents;
    if (!Number.isSafeInteger(totalCents) || totalCents <= 0) continue;
    const recordedPaymentsCents = Array.isArray(bill.payments)
      ? bill.payments.filter(payment => payment?.status !== "reversed")
          .reduce((total, payment) => assertSafeIntegerCents(total + (Number.isSafeInteger(payment?.amountCents) ? payment.amountCents : 0)), 0)
      : Number.isSafeInteger(bill.paidCents) ? bill.paidCents : 0;
    const pendingPaymentsCents = transactions
      .filter(tx => tx?.utilityBillId === bill.id && tx.status === "pending" && tx.type === "expense")
      .reduce((total, tx) => assertSafeIntegerCents(total + tx.amountCents), 0);
    const remainingCents = Math.max(0, Number.isSafeInteger(bill.remainingCents)
      ? bill.remainingCents
      : totalCents - recordedPaymentsCents);
    const forecastAmountCents = Math.max(0, remainingCents - pendingPaymentsCents);
    if (!forecastAmountCents) continue;
    pushEvent({
      id: "forecast-utility-bill-" + bill.id,
      type: "expense",
      date: bill.dueDate,
      amountCents: forecastAmountCents,
      label: [bill.utility, bill.provider].filter(Boolean).join(" · ") || "Household bill",
      source: "utility-bill",
      accountId: bill.accountId ?? null,
      categoryId: "utilities"
    }, { overdue: bill.dueDate <= asOf });
  }

  // Debt records carry a next minimum-payment date. Include that known payment
  // once; do not invent future dates when the record has no schedule.
  for (const liability of state.financialWorkspace?.liabilities ?? []) {
    const minimumPaymentCents = liability?.minimumPaymentCents;
    if (!isISODate(liability?.dueDate) || !Number.isSafeInteger(minimumPaymentCents) || minimumPaymentCents <= 0) continue;
    if (!Number.isSafeInteger(liability.balanceCents) || liability.balanceCents <= 0) continue;
    pushEvent({
      id: "forecast-liability-" + liability.id,
      type: "expense",
      date: liability.dueDate,
      amountCents: Math.min(minimumPaymentCents, liability.balanceCents),
      label: liability.name || "Debt minimum payment",
      source: "liability-minimum-payment"
    }, { overdue: liability.dueDate <= asOf });
  }

  // Income sources can provide a regular expected amount. If the next date
  // cannot be inferred from an expected day or a linked receipt, the model
  // deliberately leaves it out rather than inventing a payday.
  for (const source of activeSources) {
    const amountCents = source.expectedAmountCents;
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) continue;
    const frequency = source.frequency;
    if (!supportedIncomeFrequencies.includes(frequency)) continue;
    const linkedHistory = transactions
      .filter(tx => tx?.sourceId === source.id && tx.status === "confirmed" && tx.type === "income" && isISODate(tx.date) && tx.date <= asOf)
      .sort((left, right) => left.date.localeCompare(right.date));
    const lastLinkedDate = linkedHistory.at(-1)?.date ?? null;
    const schedule = [];
    if (frequency === "monthly" && Number.isInteger(source.expectedDay) && source.expectedDay >= 1 && source.expectedDay <= 31) {
      for (const month of [asOf.slice(0, 7), ...projectionMonths]) {
        const [year, number] = month.split("-").map(Number);
        schedule.push(monthDate(year, number - 1, source.expectedDay));
      }
    } else if (lastLinkedDate) {
      const rule = {
        id: source.id, startDate: lastLinkedDate,
        frequency: frequency === "bimonthly" ? "bimonthly" :
          frequency === "semiannual" ? "semiannual" : frequency
      };
      for (let index = 1; index < 1200; index++) {
        const date = recurrenceDate(rule, index);
        if (date > projectionEnd) break;
        schedule.push(date);
      }
    }
    const monthlyCadence = ["monthly", "bimonthly", "quarterly", "semiannual", "annual"].includes(frequency);
    for (const date of schedule) {
      const sourceMonthKey = source.id + "|" + date.slice(0, 7);
      const sourceDateKey = source.id + "|" + date;
      if (representedSourceDates.has(sourceDateKey) || occurrenceSourceDates.has(sourceDateKey) ||
          (monthlyCadence && (representedSourceMonths.has(sourceMonthKey) || occurrenceSourceMonths.has(sourceMonthKey)))) continue;
      pushEvent({
        id: "forecast-source-" + source.id + "-" + date,
        type: "income", date, amountCents, label: source.name,
        source: "income-source", sourceId: source.id, accountId: source.accountId
      }, { overdue: date <= asOf });
    }
  }

  scheduledEvents.sort((left, right) =>
    left.effectiveDate.localeCompare(right.effectiveDate) || left.type.localeCompare(right.type) || left.label.localeCompare(right.label)
  );

  const carryForwardEvents = scheduledEvents.filter(event => event.effectiveDate.slice(0, 7) === asOf.slice(0, 7));
  const carryForwardIncomeCents = carryForwardEvents.filter(event => event.type === "income")
    .reduce((sum, event) => assertSafeIntegerCents(sum + event.amountCents), 0);
  const carryForwardExpenseCents = carryForwardEvents.filter(event => event.type === "expense")
    .reduce((sum, event) => assertSafeIntegerCents(sum + event.amountCents), 0);
  let projectedCents = assertSafeIntegerCents(openingProjection + carryForwardIncomeCents - carryForwardExpenseCents);

  const projection = projectionMonths.map(month => {
    const events = scheduledEvents.filter(event => event.effectiveDate.slice(0, 7) === month);
    const scheduledIncomeCents = events.filter(event => event.type === "income")
      .reduce((sum, event) => assertSafeIntegerCents(sum + event.amountCents), 0);
    const scheduledExpenseCents = events.filter(event => event.type === "expense")
      .reduce((sum, event) => assertSafeIntegerCents(sum + event.amountCents), 0);
    const scheduledUtilityBillExpenseCents = events
      .filter(event => event.type === "expense" && event.source === "utility-bill")
      .reduce((sum, event) => assertSafeIntegerCents(sum + event.amountCents), 0);
    // A known utility bill replaces the historical utility-bill run rate for
    // that month; it must not be stacked on top of the same kind of expense.
    const baselineExpenseCents = scheduledUtilityBillExpenseCents > 0
      ? Math.max(0, adjustedExpense - assertSafeIntegerCents(Math.round(
          averageUtilityBillExpenseCents * (1 + expensePercent / 100)
        )))
      : adjustedExpense;
    const incomeCents = assertSafeIntegerCents(adjustedIncome + scheduledIncomeCents);
    const expenseCents = assertSafeIntegerCents(baselineExpenseCents + scheduledExpenseCents);
    const netCents = assertSafeIntegerCents(incomeCents - expenseCents);
    projectedCents = assertSafeIntegerCents(projectedCents + netCents);
    return {
      month, incomeCents, expenseCents, netCents,
      baselineIncomeCents: adjustedIncome,
      baselineExpenseCents,
      scheduledIncomeCents, scheduledExpenseCents,
      scheduledUtilityBillExpenseCents,
      scheduledEventCount: events.length,
      projectedBalanceCents: projectedCents
    };
  });

  const scheduledIncomeCents = scheduledEvents.filter(event => event.type === "income")
    .reduce((sum, event) => assertSafeIntegerCents(sum + event.amountCents), 0);
  const scheduledExpenseCents = scheduledEvents.filter(event => event.type === "expense")
    .reduce((sum, event) => assertSafeIntegerCents(sum + event.amountCents), 0);
  const sourceCounts = scheduledEvents.reduce((counts, event) => {
    counts[event.source] = (counts[event.source] ?? 0) + 1;
    return counts;
  }, {});
  const excludedRecurringHistory = confirmed.filter(tx =>
    (tx.recurrenceRuleId && recurringRuleIds.has(tx.recurrenceRuleId)) ||
    (tx.sourceId && recurringSourceIds.has(tx.sourceId)) ||
    (tx.subscriptionId && activeSubscriptions.some(subscription => subscription.id === tx.subscriptionId)) ||
    (tx.commitmentId && recurringCommitmentIds.has(tx.commitmentId))
  ).reduce((sum, tx) => assertSafeIntegerCents(sum + tx.amountCents), 0);

  return {
    asOf, history, baselineHistory, projection,
    incomeBasis,
    averageIncomeCents: Math.round(averageIncomeCents),
    averageExpenseCents: Math.round(averageExpenseCents),
    averageUtilityBillExpenseCents: Math.round(averageUtilityBillExpenseCents),
    sampleMonths: populated.length,
    confidence: populated.length >= 6 ? "moderate" : populated.length >= 3 ? "low" : "insufficient",
    openingBalanceCents: openingProjection,
    carryForward: {
      incomeCents: carryForwardIncomeCents,
      expenseCents: carryForwardExpenseCents,
      eventCount: carryForwardEvents.length,
      projectedOpeningBalanceCents: projectedCents - projection.reduce((sum, row) => assertSafeIntegerCents(sum + row.netCents), 0)
    },
    scheduledEvents,
    scheduledIncomeCents,
    scheduledExpenseCents,
    scheduledEventCount: scheduledEvents.length,
    scheduleSourceCounts: sourceCounts,
    excludedRecurringHistoryCents: excludedRecurringHistory,
    finalBalanceCents: projectedCents
  };
}

export function simulateDebtAmortization(liabilities, {
  extraMonthlyCents = 0, strategy = "avalanche", maxMonths = 600
} = {}) {
  if (!Array.isArray(liabilities)) throw new TypeError("A lista de dívidas é inválida.");
  if (!Number.isSafeInteger(extraMonthlyCents) || extraMonthlyCents < 0) throw new RangeError("O pagamento extra deve ser um valor não negativo em centavos.");
  if (!["avalanche","snowball"].includes(strategy)) throw new TypeError("Estratégia de amortização inválida.");
  if (!Number.isInteger(maxMonths) || maxMonths < 1 || maxMonths > 1200) throw new RangeError("Horizonte de simulação inválido.");
  const debts = liabilities.filter(item => Number(item.balanceCents) > 0).map(item => {
    if (!Number.isSafeInteger(item.balanceCents) || item.balanceCents < 0) throw new RangeError("Saldo de dívida inválido.");
    const hasAnnualRate = item.annualInterestPercent !== null &&
      item.annualInterestPercent !== undefined && item.annualInterestPercent !== "" &&
      Number.isFinite(Number(item.annualInterestPercent));
    const annualRate = hasAnnualRate
      ? Number(item.annualInterestPercent)
      : Number(item.interestPercent ?? 0) * 12;
    const minimum = Number(item.minimumPaymentCents ?? 0);
    if (!Number.isFinite(annualRate) || annualRate < 0 || annualRate > 1200 ||
        !Number.isSafeInteger(minimum) || minimum < 0) throw new RangeError("Taxa ou pagamento mínimo inválido.");
    return { id:item.id, name:String(item.name ?? "Dívida"), balanceCents:item.balanceCents,
      annualRate, monthlyRate:annualRate / 1200, minimumPaymentCents:minimum, interestPaidCents:0, paidOffMonth:null };
  });
  if (!debts.length) return { strategy, months:0, totalInterestCents:0, totalPaidCents:0, paidOff:true, debts:[], timeline:[] };
  const timeline=[];
  const firstMonthBalances={};
  let totalInterestCents=0,totalPaidCents=0,paidOff=false;
  for(let month=1;month<=maxMonths;month++){
    let monthInterest=0,monthPaid=0;
    for(const debt of debts){
      if(debt.balanceCents<=0) continue;
      const interest=Math.round(debt.balanceCents*debt.monthlyRate);
      debt.balanceCents+=interest;debt.interestPaidCents+=interest;
      monthInterest+=interest;
    }
    for(const debt of debts){
      if(debt.balanceCents<=0||!debt.minimumPaymentCents) continue;
      const payment=Math.min(debt.balanceCents,debt.minimumPaymentCents);
      debt.balanceCents-=payment;monthPaid+=payment;
      if(debt.balanceCents===0&&debt.paidOffMonth===null) debt.paidOffMonth=month;
    }
    const priority=[...debts].filter(debt=>debt.balanceCents>0).sort((a,b)=>
      strategy==="avalanche" ? (b.annualRate-a.annualRate || a.balanceCents-b.balanceCents) :
        (a.balanceCents-b.balanceCents || b.annualRate-a.annualRate));
    let extra=extraMonthlyCents;
    for(const debt of priority){
      if(extra<=0) break;
      const payment=Math.min(extra,debt.balanceCents);
      debt.balanceCents-=payment;extra-=payment;monthPaid+=payment;
      if(debt.balanceCents===0&&debt.paidOffMonth===null) debt.paidOffMonth=month;
    }
    if(month===1) for(const debt of debts) firstMonthBalances[debt.id]=debt.balanceCents;
    totalInterestCents+=monthInterest;totalPaidCents+=monthPaid;
    timeline.push({month,interestCents:monthInterest,paidCents:monthPaid,remainingCents:debts.reduce((sum,debt)=>sum+debt.balanceCents,0)});
    if(debts.every(debt=>debt.balanceCents===0)){paidOff=true;break;}
    if(monthPaid<=monthInterest){break;}
  }
  return {strategy,months:timeline.length,totalInterestCents,totalPaidCents,paidOff,
    debts:debts.map(({monthlyRate,...debt})=>({...debt,firstMonthBalanceCents:firstMonthBalances[debt.id]??debt.balanceCents,finalBalanceCents:debt.balanceCents})),timeline};
}
