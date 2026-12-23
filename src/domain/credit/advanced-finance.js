import { currentLocalISODate, isISODate, isISOMonth } from "../core/ledger.js";
import { assertCents, assertSafeIntegerCents } from "../core/money.js";

const id = () => crypto.randomUUID();
const text = (v, label) => { if (typeof v !== "string" || !v.trim()) throw new TypeError(label + " obrigatório."); return v.trim(); };
const cents = (v) => { const n = assertCents(v); if (n <= 0) throw new RangeError("O valor deve ser maior que zero."); return n; };
const date = (v) => { if (!isISODate(v)) throw new TypeError("Data inválida."); return v; };
const sumCents = (rows, predicate = () => true) => rows.filter(predicate).reduce((sum, row) => {
  const value = assertCents(row.amountCents);
  return assertSafeIntegerCents(sum + value);
}, 0);

export function createCreditCard(input) {
  const limitCents = cents(input.limitCents);
  if (!Number.isInteger(input.closingDay) || input.closingDay < 1 || input.closingDay > 31 || !Number.isInteger(input.dueDay) || input.dueDay < 1 || input.dueDay > 31) throw new RangeError("Fechamento e vencimento devem estar entre 1 e 31.");
  const purpose = input.purpose ?? "general";
  const revolvingMonthlyPercent = Number(input.revolvingMonthlyPercent ?? 0);
  const lateFeeCents = Number(input.lateFeeCents ?? 0);
  const minimumPaymentCents = Number(input.minimumPaymentCents ?? 0);
  if (!Number.isSafeInteger(lateFeeCents) || lateFeeCents < 0) throw new RangeError("A multa por atraso deve ser um valor inteiro não negativo em centavos.");
  if (!Number.isSafeInteger(minimumPaymentCents) || minimumPaymentCents < 0) throw new RangeError("O pagamento mínimo deve ser um valor inteiro não negativo em centavos.");
  if (!Number.isFinite(revolvingMonthlyPercent) || revolvingMonthlyPercent < 0 || revolvingMonthlyPercent > 100) throw new RangeError("A taxa rotativa mensal deve estar entre 0% e 100%.");
  if (!["general","online","in-person","reserve"].includes(purpose)) throw new TypeError("Finalidade do cartão inválida.");
  return {
    id: input.id ?? id(),
    name: text(input.name,"Nome do cartão"),
    issuer: String(input.issuer ?? "").trim().slice(0,100),
    purpose,
    isPrimary: input.isPrimary === true,
    accountId: text(input.accountId,"Conta de liquidação"),
    limitCents,
    closingDay: input.closingDay,
    dueDay: input.dueDay,
    active: input.active !== false,
    revolvingMonthlyPercent,
    minimumPaymentCents,
    lateFeeCents,
    createdAt: input.createdAt ?? new Date().toISOString()
  };
}
export function cardAvailableLimit(card, transactions) {
  if (!card || !Number.isSafeInteger(card.limitCents) || card.limitCents < 0) {
    throw new RangeError("O limite do cartão precisa ser um inteiro não negativo em centavos.");
  }
  if (!Array.isArray(transactions)) throw new TypeError("A lista de movimentações do cartão é inválida.");
  const belongsToCard = transaction => transaction.cardId === card.id;
  const used = sumCents(transactions, transaction =>
    belongsToCard(transaction) && transaction.status === "confirmed" && transaction.type === "expense"
  );
  const payments = sumCents(transactions, transaction =>
    belongsToCard(transaction) && transaction.cardPayment === true && transaction.status === "confirmed"
  );
  const reserved = sumCents(transactions, transaction =>
    belongsToCard(transaction) && transaction.status === "pending" &&
    transaction.type === "expense" && Boolean(transaction.installmentPlanId)
  );
  const netUsed = Math.max(0, used - payments);
  const available = BigInt(card.limitCents) - BigInt(netUsed) - BigInt(reserved);
  return available > 0n ? Number(available) : 0;
}
export function createAsset(input) {
  return { id: input.id ?? id(), name: text(input.name,"Nome do activo"), kind: input.kind ?? "other", acquiredAt: date(input.acquiredAt), acquisitionValueCents: cents(input.acquisitionValueCents), currentValueCents: cents(input.currentValueCents ?? input.acquisitionValueCents), notes: String(input.notes ?? "").slice(0,500), active: input.active !== false };
}
export function updateAssetValuation(asset, valueCents, valuationDate) {
  const valuation={date:date(valuationDate),valueCents:cents(valueCents)};
  return { ...asset, currentValueCents:valuation.valueCents, valuationDate:valuation.date, valuationHistory:[...(asset.valuationHistory??[]),valuation] };
}

export function cardCycleForDate(card, purchaseDate) {
  if (!isISODate(purchaseDate)) throw new TypeError("Data da compra inválida.");
  const date = new Date(purchaseDate + "T00:00:00.000Z");
  const closeDay = card.closingDay;
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const closeThisMonth = new Date(Date.UTC(year, month, Math.min(closeDay, new Date(Date.UTC(year, month + 1, 0)).getUTCDate())));
  const closing = date <= closeThisMonth ? closeThisMonth : new Date(Date.UTC(year, month + 1, Math.min(closeDay, new Date(Date.UTC(year, month + 2, 0)).getUTCDate())));
  const previousMonth = new Date(Date.UTC(closing.getUTCFullYear(), closing.getUTCMonth() - 1, 1));
  const previousCloseDay = Math.min(closeDay, new Date(Date.UTC(previousMonth.getUTCFullYear(), previousMonth.getUTCMonth() + 1, 0)).getUTCDate());
  const cycleStart = new Date(Date.UTC(previousMonth.getUTCFullYear(), previousMonth.getUTCMonth(), previousCloseDay + 1));
  let dueYear = closing.getUTCFullYear();
  let dueMonth = closing.getUTCMonth();
  if (card.dueDay <= closing.getUTCDate()) { dueMonth++; if (dueMonth > 11) { dueMonth = 0; dueYear++; } }
  const due = new Date(Date.UTC(dueYear, dueMonth, Math.min(card.dueDay, new Date(Date.UTC(dueYear, dueMonth + 1, 0)).getUTCDate())));
  return { startDate: isoCardDate(cycleStart), closingDate: isoCardDate(closing), dueDate: isoCardDate(due) };
}
function isoCardDate(value) { return value.toISOString().slice(0, 10); }

export function cardStatementForDate(card, transactions, purchaseDate) {
  const cycle = cardCycleForDate(card, purchaseDate);
  const purchases = transactions.filter(tx => tx.cardId === card.id && tx.type === "expense" &&
    tx.status === "confirmed" && tx.date >= cycle.startDate && tx.date <= cycle.closingDate)
    .reduce((sum, tx) => assertSafeIntegerCents(sum + tx.amountCents), 0);
  return { ...cycle, purchasesCents: purchases, availableLimitCents: cardAvailableLimit(card, transactions) };
}
export function cardStatement(card, transactions, month) {
  if (!isISOMonth(month)) throw new TypeError("Mês da factura inválido.");
  if (!Array.isArray(transactions)) throw new TypeError("A lista de movimentações da factura é inválida.");
  const forCard = transaction => transaction.cardId === card.id;
  const confirmedPurchase = transaction =>
    forCard(transaction) && transaction.type === "expense" && transaction.status === "confirmed";
  const confirmedPayment = transaction =>
    forCard(transaction) && transaction.cardPayment === true && transaction.status === "confirmed";
  const purchases = sumCents(transactions, transaction =>
    confirmedPurchase(transaction) && transaction.date.slice(0, 7) === month
  );
  const payments = sumCents(transactions, transaction =>
    confirmedPayment(transaction) && transaction.date.slice(0, 7) === month
  );
  const purchasesToDate = sumCents(transactions, transaction =>
    confirmedPurchase(transaction) && transaction.date.slice(0, 7) <= month
  );
  const paymentsToDate = sumCents(transactions, transaction =>
    confirmedPayment(transaction) && transaction.date.slice(0, 7) <= month
  );
  return {
    month,
    purchasesCents: purchases,
    paymentsCents: payments,
    outstandingCents: Math.max(0, purchasesToDate - paymentsToDate),
    availableLimitCents: cardAvailableLimit(card, transactions)
  };
}
export function createRecurrenceRule(input) {
  const frequency = input.frequency ?? "monthly";
  if (!["daily","weekly","biweekly","monthly","quarterly","annual"].includes(frequency)) throw new TypeError("Frequência de recorrência inválida.");
  return { id: input.id ?? id(), name: text(input.name,"Nome da recorrência"), type: input.type === "income" ? "income" : "expense", amountCents: cents(input.amountCents), accountId: text(input.accountId,"Conta"), frequency, startDate: date(input.startDate), endDate: input.endDate ? date(input.endDate) : null, categoryId: input.categoryId ?? null, active: input.active !== false, lastGeneratedDate: input.lastGeneratedDate ?? null };
}
export function dueRecurrences(rules, throughDate) {
  date(throughDate);
  return rules.filter(r => r.active && r.startDate <= throughDate && (!r.endDate || r.endDate >= r.startDate));
}
function quantityMilli(value) {
  const quantity=Number(value);
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000) {
    throw new RangeError("A quantidade deve ser positiva e não pode ultrapassar 1.000.000 unidades.");
  }
  const scaled=quantity*1000;
  const rounded=Math.round(scaled);
  if (Math.abs(scaled-rounded)>1e-7) throw new RangeError("A quantidade aceita até três casas decimais.");
  return rounded;
}
function safeProductCents(unitCents, quantityThousandths) {
  const product=BigInt(assertCents(unitCents))*BigInt(quantityThousandths);
  const rounded=(product+500n)/1000n;
  if (rounded<=0n || rounded>BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError("Valor total da compra fora do intervalo seguro.");
  return Number(rounded);
}

export function createShoppingList(input) {
  const items=input.items??[];
  if(!Array.isArray(items))throw new TypeError("Os produtos da lista precisam ser informados como uma lista.");
  const seen=new Set();
  const normalizedItems=items.map(item=>{
    if(!item||typeof item!=="object"||Array.isArray(item))throw new TypeError("Produto da lista inválido.");
    const itemId=item.id??id();
    if(typeof itemId!=="string"||!itemId.trim()||seen.has(itemId))throw new Error("Identificador de produto ausente ou duplicado.");
    seen.add(itemId);
    const milli=quantityMilli(item.quantity??1);
    const unit=item.estimatedUnitCents==null?null:cents(item.estimatedUnitCents);
    return {id:itemId,name:text(item.name,"Produto"),quantity:milli/1000,estimatedUnitCents:unit,purchased:false,transactionId:null};
  });
  return {id:input.id??id(),name:text(input.name,"Nome da lista"),status:"open",items:normalizedItems,createdAt:input.createdAt??new Date().toISOString()};
}
export function createGoal(input) {
  return { id: input.id ?? id(), name: text(input.name,"Nome da meta"), targetCents: cents(input.targetCents), reserveAccountId: text(input.reserveAccountId,"Conta de reserva"), deadline: input.deadline ? date(input.deadline) : null, active: true, createdAt: input.createdAt ?? new Date().toISOString() };
}
export function goalProgress(goal, transactions) {
  if (!goal || !Number.isSafeInteger(goal.targetCents) || goal.targetCents <= 0) {
    throw new RangeError("A meta precisa ter um valor-alvo positivo em centavos.");
  }
  if (!Array.isArray(transactions)) throw new TypeError("A lista de movimentações da meta é inválida.");
  const linked = transactions.filter(transaction =>
    transaction.goalId === goal.id && transaction.status === "confirmed" && transaction.type === "transfer" &&
    isISODate(transaction.date) && transaction.date <= currentLocalISODate()
  );
  const contributed = sumCents(linked, transaction => transaction.destinationAccountId === goal.reserveAccountId);
  const withdrawn = sumCents(linked, transaction => transaction.accountId === goal.reserveAccountId);
  const netContributed = Math.max(0, contributed - withdrawn);
  return {
    contributedCents: netContributed,
    remainingCents: Math.max(0, goal.targetCents - netContributed),
    ratio: Math.min(1, netContributed / goal.targetCents)
  };
}

export function createProject(input) {
  return { id: input.id ?? id(), name: text(input.name,"Nome do projecto"), budgetCents: cents(input.budgetCents), goalId: input.goalId ?? null, status: "active", startDate: date(input.startDate), targetDate: input.targetDate ? date(input.targetDate) : null, notes: String(input.notes ?? "").slice(0,500) };
}
export function createProtectionPlan(input) {
  return { id: input.id ?? id(), name: text(input.name,"Nome do plano"), kind: input.kind ?? "income-shock", targetCents: cents(input.targetCents), reserveAccountId: text(input.reserveAccountId,"Conta de reserva"), monthlyEssentialCents: input.monthlyEssentialCents == null ? null : cents(input.monthlyEssentialCents), coverageMonths: input.coverageMonths ?? null, active: true, notes: String(input.notes ?? "").slice(0,500) };
}
export function assessProtection(plan, availableReserveCents) {
  const coverageMonths = plan.monthlyEssentialCents ? availableReserveCents / plan.monthlyEssentialCents : null;
  return { gapCents: Math.max(0,plan.targetCents-availableReserveCents), coverageMonths, status: availableReserveCents >= plan.targetCents ? "covered" : "gap" };
}
export function createBudget(input) {
  return { id: input.id ?? id(), name: text(input.name,"Nome do orçamento"), categoryId: text(input.categoryId,"Categoria"), limitCents: cents(input.limitCents), month: input.month, active: true };
}
export function createShoppingPurchase(state, listId, itemId, { accountId, date: purchaseDate }) {
  const list=state.shoppingLists.find(item=>item.id===listId);
  if(!list)throw new Error("Lista não encontrada.");
  const item=list.items.find(product=>product.id===itemId);
  if(!item||item.purchased)throw new Error("Produto inexistente ou já comprado.");
  if(!Number.isSafeInteger(item.estimatedUnitCents)||item.estimatedUnitCents<=0) throw new Error("Defina um valor unitário válido antes de registar a compra.");
  if(!state.accounts.some(account=>account.id===accountId&&account.type!=="credit")) throw new Error("Seleccione uma conta válida para pagar a compra.");
  const quantity=quantityMilli(item.quantity);
  const totalCents=safeProductCents(item.estimatedUnitCents,quantity);
  const transaction={id:"shopping-"+list.id+"-"+item.id,type:"expense",status:"confirmed",amountCents:totalCents,date:date(purchaseDate),accountId,destinationAccountId:null,description:item.name,categoryId:"shopping",shoppingItemId:item.id,createdAt:new Date().toISOString()};
  if(state.transactions.some(existing=>existing.id===transaction.id)) throw new Error("Compra já lançada no livro.");
  return {...state,transactions:[...state.transactions,transaction],shoppingLists:state.shoppingLists.map(existing=>existing.id===listId?{...existing,items:existing.items.map(product=>product.id===itemId?{...product,purchased:true,transactionId:transaction.id}:product)}:existing),result:transaction};
}
