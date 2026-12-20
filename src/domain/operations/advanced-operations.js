import { createTransaction, isISODate, currentLocalISODate, calculateBalances } from "../core/ledger.js";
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
  const months = rule.frequency === "quarterly" ? index * 3 :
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
    if (!state.accounts.some(account => account.id === accountId)) throw new Error("Conta de pagamento inexistente.");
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
  if (referenceIncomeCents !== null && (!Number.isSafeInteger(referenceIncomeCents) || referenceIncomeCents < 0)) {
    throw new RangeError("Rendimento de referência inválido.");
  }

  const [referenceYear, referenceMonth] = asOf.split("-").map(Number);
  const periods = [];
  for (let offset = 11; offset >= 0; offset--) {
    const date = new Date(Date.UTC(referenceYear, referenceMonth - 1 - offset, 1));
    periods.push(iso(date).slice(0, 7));
  }

  const confirmed = state.transactions.filter(tx =>
    tx.status === "confirmed" &&
    (tx.type === "income" || tx.type === "expense") &&
    isISODate(tx.date) &&
    tx.date <= asOf &&
    Number.isSafeInteger(tx.amountCents) &&
    tx.amountCents >= 0
  );
  const sumMonth = (month, type) => confirmed
    .filter(tx => tx.type === type && tx.date.startsWith(month))
    .reduce((sum, tx) => assertSafeIntegerCents(sum + tx.amountCents), 0);
  const history = periods.map(month => ({
    month,
    incomeCents: sumMonth(month, "income"),
    expenseCents: sumMonth(month, "expense")
  }));
  const populated = history.filter(row => row.incomeCents > 0 || row.expenseCents > 0);
  const recent = history.slice(-6);
  const avg = key => recent.reduce((sum, row) => assertSafeIntegerCents(sum + row[key]), 0) / recent.length;
  const historicalIncomeCents = avg("incomeCents");
  const incomeBasis = populated.some(row => row.incomeCents > 0)
    ? "history"
    : referenceIncomeCents > 0 ? "profile" : "history";
  const averageIncomeCents = incomeBasis === "profile" ? referenceIncomeCents : historicalIncomeCents;
  const averageExpenseCents = avg("expenseCents");

  const balances = Object.values(calculateBalances(state.accounts, state.transactions, asOf));
  const openingProjection = balances.reduce((sum, value) => assertSafeIntegerCents(sum + value), 0);
  let projectedCents = openingProjection;
  const adjustedIncome = assertSafeIntegerCents(Math.round(averageIncomeCents * (1 + incomePercent / 100)));
  const adjustedExpense = assertSafeIntegerCents(Math.round(averageExpenseCents * (1 + expensePercent / 100)));
  const netCents = assertSafeIntegerCents(adjustedIncome - adjustedExpense);
  const projection = [];
  for (let index = 1; index <= months; index++) {
    projectedCents = assertSafeIntegerCents(projectedCents + netCents);
    const date = new Date(Date.UTC(referenceYear, referenceMonth - 1 + index, 1));
    projection.push({
      month: iso(date).slice(0, 7),
      incomeCents: adjustedIncome,
      expenseCents: adjustedExpense,
      netCents,
      projectedBalanceCents: projectedCents
    });
  }
  return {
    asOf,
    history,
    projection,
    incomeBasis,
    averageIncomeCents: Math.round(averageIncomeCents),
    averageExpenseCents: Math.round(averageExpenseCents),
    sampleMonths: populated.length,
    confidence: populated.length >= 6 ? "moderate" : populated.length >= 3 ? "low" : "insufficient",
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
