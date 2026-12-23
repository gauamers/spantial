import { calculateBalances, createTransaction, currentLocalISODate, isISODate } from "../domain/core/ledger.js";
import { createCreditCard, createAsset, createRecurrenceRule, createShoppingList, createGoal, createProject, createProtectionPlan, createBudget, createShoppingPurchase, updateAssetValuation, goalProgress } from "../domain/credit/advanced-finance.js";
import { createCommitment } from "../domain/planning/commitments.js";
import { createIncomeSource, createIncomeOccurrence } from "../domain/planning/income.js";
import { appendAudit } from "../domain/core/financial-state.js";
import { getCardCycleStatements } from "../domain/operations/reconciliation.js";

const uid=()=>crypto.randomUUID();
const add=(state,key,value,action)=>appendAudit({...state,[key]:[...state[key],value]},action,key,value.id);
export function addCreditCard(state,input) {
  const account={id:uid(),name:input.name+" · Cartão",type:"credit",openingBalanceCents:0,currency:state.settings?.currency??"BRL",archivedAt:null};
  const card=createCreditCard({...input,accountId:account.id});
  const cards=card.isPrimary
    ? state.creditCards.map(existing=>({...existing,isPrimary:false}))
    : state.creditCards;
  return add({...state,accounts:[...state.accounts,account],creditCards:cards},"creditCards",card,"card-created");
}
export function setCreditCardActive(state,cardId,active) {
  const card=state.creditCards.find(item=>item.id===cardId);
  if(!card) throw new Error("Cartão não encontrado.");
  if(typeof active!=="boolean") throw new TypeError("Estado do cartão inválido.");
  return appendAudit({
    ...state,
    creditCards:state.creditCards.map(item=>item.id===cardId?{...item,active}:item)
  },active?"card-reactivated":"card-archived","creditCards",cardId,{name:card.name});
}
export function addAsset(state,input) { return add(state,"assets",createAsset(input),"asset-created"); }
export function addRecurrence(state,input) { return add(state,"recurrenceRules",createRecurrenceRule(input),"recurrence-created"); }
export function addShoppingList(state,input) { return add(state,"shoppingLists",createShoppingList(input),"shopping-list-created"); }
export function addGoal(state,input) { if (!state.accounts.some(a=>a.id===input.reserveAccountId && a.type==="reserve" && (!a.currency || a.currency===(state.settings?.currency??"BRL")))) throw new Error("A meta precisa de uma conta de reserva deste perfil monetário."); return add(state,"goals",createGoal(input),"goal-created"); }
export function addProject(state,input) { return add(state,"projects",createProject(input),"project-created"); }
export function addProtectionPlan(state,input) { if (!state.accounts.some(a=>a.id===input.reserveAccountId && a.type==="reserve" && (!a.currency || a.currency===(state.settings?.currency??"BRL")))) throw new Error("A protecção precisa de uma conta de reserva deste perfil monetário."); return add(state,"protectionPlans",createProtectionPlan(input),"protection-plan-created"); }
export function addBudget(state,input) { return add(state,"budgets",createBudget(input),"budget-created"); }
export function addIncomeSource(state,input) { return add(state,"incomeSources",createIncomeSource(input),"income-source-created"); }
export function addIncomeForecast(state,input) { return add(state,"incomeOccurrences",createIncomeOccurrence(input),"income-forecast-created"); }
export function addCommitment(state,input) { return add(state,"commitments",createCommitment(input),"commitment-created"); }
function advanceSubscriptionDate(date, frequency) {
  const [year, month, day] = date.split("-").map(Number);
  if (frequency === "weekly" || frequency === "biweekly") {
    const value = new Date(Date.UTC(year, month - 1, day + (frequency === "weekly" ? 7 : 14)));
    return value.toISOString().slice(0, 10);
  }
  const months = frequency === "quarterly" ? 3 : frequency === "annual" ? 12 : 1;
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(day, lastDay))).toISOString().slice(0, 10);
}
export function recordSubscriptionPayment(state, subscriptionId, { accountId, date, amountCents = null }) {
  const subscriptions = state.financialWorkspace?.subscriptions ?? [];
  const subscription = subscriptions.find(item => item.id === subscriptionId);
  if (!subscription || subscription.status !== "active") throw new Error("A assinatura não está activa ou não foi encontrada.");
  if (!isISODate(date)) throw new TypeError("Data de pagamento inválida.");
  if (subscription.lastPaidDate && isISODate(subscription.renewalDate) && date < subscription.renewalDate) {
    throw new Error("O próximo ciclo da assinatura ainda não venceu.");
  }
  const account = state.accounts.find(item => item.id === accountId && item.type !== "credit");
  if (!account || (account.currency && account.currency !== (state.settings?.currency ?? "BRL"))) {
    throw new Error("Conta de pagamento inexistente ou pertencente a outro perfil monetário.");
  }
  const value = amountCents ?? subscription.amountCents;
  if (!Number.isSafeInteger(value) || value <= 0) throw new RangeError("O valor da assinatura deve ser positivo.");
  if (!["weekly","monthly","quarterly","annual"].includes(subscription.frequency)) {
    throw new Error("Defina uma periodicidade válida antes de registar o pagamento.");
  }
  const cycleDate = isISODate(subscription.renewalDate) ? subscription.renewalDate : date;
  const transactionId = "subscription-payment-" + subscription.id + "-" + cycleDate;
  if (state.transactions.some(item => item.id === transactionId || (item.subscriptionId === subscription.id && item.subscriptionCycleDate === cycleDate))) {
    throw new Error("Este ciclo da assinatura já foi pago e registado.");
  }
  const transaction = createTransaction({
    id: transactionId,
    type: "expense",
    status: "confirmed",
    amountCents: value,
    date,
    accountId,
    description: "Subscription: " + subscription.name,
    categoryId: "subscriptions",
    subscriptionId: subscription.id,
    subscriptionCycleDate: cycleDate
  });
  const nextAnchor = cycleDate > date ? cycleDate : date;
  const nextRenewalDate = advanceSubscriptionDate(nextAnchor, subscription.frequency);
  const next = {
    ...state,
    transactions: [...state.transactions, transaction],
    financialWorkspace: {
      ...state.financialWorkspace,
      subscriptions: subscriptions.map(item => item.id === subscription.id
        ? { ...item, lastPaidDate: date, lastPaidCents: value, renewalDate: nextRenewalDate }
        : item)
    }
  };
  return appendAudit(next, "subscription-payment", "subscriptions", subscription.id, {
    transactionId, cycleDate, amountCents: value, nextRenewalDate
  });
}

export function addTransaction(state,input) {
  const tx=createTransaction(input);
  const currency=state.settings?.currency??"BRL";
  const source=state.accounts.find(account=>account.id===tx.accountId);
  if (!source) throw new Error("Conta inexistente.");
  if (source.currency && source.currency!==currency) throw new Error("A conta pertence a outro perfil monetário.");
  if (tx.type==="transfer") {
    const destination=state.accounts.find(account=>account.id===tx.destinationAccountId);
    if (!destination) throw new Error("Conta de destino inexistente.");
    if (destination.currency && destination.currency!==currency) throw new Error("A conta de destino pertence a outro perfil monetário.");
  }
  if (state.transactions.some(t=>t.id===tx.id)) throw new Error("Movimentação duplicada.");
  return add(state,"transactions",tx,"transaction-created");
}
export function purchaseShoppingItem(state,listId,itemId,input) {
  const next=createShoppingPurchase(state,listId,itemId,input);
  return appendAudit(next,"shopping-purchase","shoppingLists",listId,{itemId});
}
export function contributeToGoal(state,goalId,{fromAccountId,amountCents,date}) {
  const goal=state.goals.find(item=>item.id===goalId);
  if (!goal || goal.active === false) throw new Error("Meta inactiva ou inexistente.");
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) throw new RangeError("O aporte deve ser um valor positivo em centavos.");
  if (typeof date !== "string" || date > currentLocalISODate()) throw new Error("A data do aporte confirmado não pode estar no futuro.");
  const progress=goalProgress(goal,state.transactions);
  if (amountCents>progress.remainingCents) throw new Error("O aporte ultrapassa o valor restante da meta.");
  if (!state.accounts.some(account=>account.id===fromAccountId&&account.type!=="credit"&&(!account.currency||account.currency===(state.settings?.currency??"BRL"))) ||
      !state.accounts.some(account=>account.id===goal.reserveAccountId&&account.type==="reserve"&&(!account.currency||account.currency===(state.settings?.currency??"BRL")))) {
    throw new Error("Conta de origem ou reserva inexistente.");
  }
  const paymentId="goal-"+goal.id+"-"+date+"-"+amountCents;
  if (state.transactions.some(transaction=>transaction.id===paymentId)) throw new Error("Este aporte já foi registado.");
  const tx=createTransaction({
    id:paymentId,type:"transfer",status:"confirmed",amountCents,date,accountId:fromAccountId,
    destinationAccountId:goal.reserveAccountId,description:"Aporte: "+goal.name,goalId
  });
  return add(state,"transactions",tx,"goal-contribution");
}
export function withdrawFromGoal(state,goalId,{toAccountId,amountCents,date}) {
  const goal=state.goals.find(item=>item.id===goalId);
  if (!goal) throw new Error("Meta inexistente.");
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) throw new RangeError("O resgate deve ser um valor positivo em centavos.");
  if (typeof date !== "string" || date > currentLocalISODate()) throw new Error("A data do resgate confirmado não pode estar no futuro.");
  if (toAccountId === goal.reserveAccountId ||
      !state.accounts.some(account=>account.id===toAccountId&&account.type!=="credit") ||
      !state.accounts.some(account=>account.id===goal.reserveAccountId&&account.type==="reserve")) {
    throw new Error("Seleccione uma conta de destino diferente da conta de reserva.");
  }
  const progress=goalProgress(goal,state.transactions);
  if (amountCents>progress.contributedCents) throw new Error("O resgate ultrapassa o valor actualmente acumulado nesta meta.");
  const balances=calculateBalances(state.accounts,state.transactions,currentLocalISODate());
  if ((balances[goal.reserveAccountId]??0)<amountCents) {
    throw new Error("A conta de reserva não dispõe de saldo confirmado suficiente para este resgate.");
  }
  const transactionId="goal-withdrawal-"+goal.id+"-"+date+"-"+amountCents;
  if (state.transactions.some(transaction=>transaction.id===transactionId)) {
    throw new Error("Este resgate já foi registado.");
  }
  const tx=createTransaction({
    id:transactionId,type:"transfer",status:"confirmed",amountCents,date,
    accountId:goal.reserveAccountId,destinationAccountId:toAccountId,
    description:"Resgate: "+goal.name,goalId
  });
  return add(state,"transactions",tx,"goal-withdrawal");
}
export function payCreditCard(state,cardId,{fromAccountId,amountCents,date,statementCycleId=null}) {
  const card=state.creditCards.find(c=>c.id===cardId);
  if (!card) throw new Error("Cartão não encontrado.");
  if(!Number.isSafeInteger(amountCents)||amountCents<=0)throw new RangeError("O pagamento deve ser maior que zero.");
  const statements=getCardCycleStatements(card,state.transactions);
  const outstanding=statementCycleId
    ? statements.find(item=>item.id===statementCycleId)?.remainingCents??0
    : statements.reduce((total,item)=>total+item.remainingCents,0);
  if (amountCents>outstanding) throw new Error("O pagamento excede o saldo em aberto da factura seleccionada.");
  if (!state.accounts.some(a=>a.id===fromAccountId&&a.type!=="credit"&&(!a.currency||a.currency===(state.settings?.currency??"BRL")))) throw new Error("Conta de pagamento inexistente ou pertencente a outro perfil monetário.");
  if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new TypeError("Data de pagamento inválida.");
  const paymentId="card-payment-"+card.id+"-"+(statementCycleId??"oldest")+"-"+date+"-"+amountCents;
  if (state.transactions.some(t=>t.id===paymentId)) throw new Error("Este pagamento já foi registado.");
  const tx=createTransaction({id:paymentId,type:"transfer",status:"confirmed",amountCents,date,accountId:fromAccountId,destinationAccountId:card.accountId,description:"Pagamento da fatura: "+card.name,cardId,cardPayment:true,statementCycleId});
  return add(state,"transactions",tx,"credit-card-payment");
}
export function generateRecurringTransaction(state,ruleId,occurrenceDate) {
  const rule=state.recurrenceRules.find(r=>r.id===ruleId);
  if (!rule || !rule.active) throw new Error("Recorrência inactiva ou inexistente.");
  if (rule.lastGeneratedDate===occurrenceDate) throw new Error("Esta ocorrência já foi gerada.");
  const tx=createTransaction({id:"recurrence-"+rule.id+"-"+occurrenceDate,type:rule.type,status:"pending",amountCents:rule.amountCents,date:occurrenceDate,accountId:rule.accountId,description:rule.name,categoryId:rule.categoryId,recurrenceRuleId:rule.id});
  if (state.transactions.some(t=>t.id===tx.id)) throw new Error("Ocorrência já existe no livro.");
  return appendAudit({...state,transactions:[...state.transactions,tx],recurrenceRules:state.recurrenceRules.map(r=>r.id===rule.id?{...r,lastGeneratedDate:occurrenceDate}:r)},"recurrence-generated","recurrenceRules",rule.id);
}

export function purchaseOnCreditCard(state,cardId,{amountCents,date,description,id}){
  const card=state.creditCards.find(c=>c.id===cardId);
  if(!card) throw new Error("Cartão não encontrado.");
  const cardAccount=state.accounts.find(account=>account.id===card.accountId);
  if(!cardAccount || (cardAccount.currency && cardAccount.currency!==(state.settings?.currency??"BRL"))) throw new Error("O cartão pertence a outro perfil monetário.");
  if(!Number.isSafeInteger(amountCents)||amountCents<=0) throw new TypeError("Valor da compra inválido.");
  if(amountCents>cardAvailable(card,state.transactions)) throw new Error("A compra ultrapassa o limite disponível do cartão.");
  const tx=createTransaction({id:id??"card-purchase-"+card.id+"-"+date+"-"+amountCents,type:"expense",status:"confirmed",amountCents,date,accountId:card.accountId,description:description??"Compra no cartão",cardId});
  if(state.transactions.some(t=>t.id===tx.id)) throw new Error("Esta compra já foi lançada.");
  return add(state,"transactions",tx,"credit-card-purchase");
}
function cardAvailable(card,transactions){
  const spent=transactions.filter(t=>t.cardId===card.id&&t.type==="expense"&&t.status==="confirmed").reduce((n,t)=>n+t.amountCents,0);
  const paid=transactions.filter(t=>t.cardId===card.id&&t.cardPayment&&t.status==="confirmed").reduce((n,t)=>n+t.amountCents,0);
  const reserved=transactions.filter(t=>t.cardId===card.id&&t.type==="expense"&&t.status==="pending"&&t.installmentPlanId).reduce((n,t)=>n+t.amountCents,0);
  return Math.max(0,card.limitCents-spent+paid-reserved);
}
export function recordUtilityBillPayment(state,billId,{amountCents,date,accountId=null,cardId=null}) {
  const bills=state.financialWorkspace?.utilityBills??[];
  const requestedBill=bills.find(item=>item.id===billId);
  if(!requestedBill)throw new Error("Conta doméstica não encontrada.");
  let bill=requestedBill;
  const visited=new Set();
  while(bill.rolledOverTo&&!visited.has(bill.id)){
    visited.add(bill.id);
    const next=bills.find(item=>item.id===bill.rolledOverTo);
    if(!next)break;
    bill=next;
  }
  if(!Number.isSafeInteger(amountCents)||amountCents<=0) throw new RangeError("O pagamento deve ser maior que zero.");
  if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new TypeError("Data de pagamento inválida.");
  const payments=Array.isArray(bill.payments)?bill.payments:[];
  const paid=payments.reduce((sum,item)=>sum+Number(item.amountCents||0),0);
  const total=Number(bill.actualAmountCents??bill.amountCents??0);
  const remaining=Math.max(0,Number(bill.remainingCents??(total-paid)));
  if(!Number.isSafeInteger(total)||total<=0||amountCents>remaining) throw new RangeError("O pagamento ultrapassa o saldo em aberto da conta.");
  const paymentId="utility-payment-"+bill.id+"-"+date+"-"+amountCents;
  if(state.transactions.some(item=>item.id===paymentId)) throw new Error("Este pagamento já foi registado.");
  const description="Pagamento de "+(bill.utility??"conta doméstica")+" · "+(bill.provider??bill.name??"fornecedor");
  let next;
  if(cardId){
    const card=state.creditCards.find(item=>item.id===cardId&&item.active!==false);
    if(!card) throw new Error("Cartão activo não encontrado.");
    next=purchaseOnCreditCard(state,cardId,{id:paymentId,amountCents,date,description});
    next={...next,transactions:next.transactions.map(item=>item.id===paymentId?{...item,utilityBillId:bill.id}:item)};
  }else{
    if(!state.accounts.some(item=>item.id===accountId&&item.type!=="credit")) throw new Error("Conta de pagamento inexistente ou inválida.");
    next=addTransaction(state,{id:paymentId,type:"expense",status:"confirmed",amountCents,date,accountId,description,categoryId:"utilities",utilityBillId:bill.id});
  }
  const paidAfter=paid+amountCents;
  const balanceAfter=remaining-amountCents;
  const updatedBill={...bill,payments:[...payments,{id:paymentId,transactionId:paymentId,amountCents,date,accountId:cardId?null:accountId,cardId}],paidCents:paidAfter,remainingCents:balanceAfter,status:balanceAfter===0?"paid":(bill.dueDate&&bill.dueDate<date?"overdue":"partial")};
  next={...next,financialWorkspace:{...next.financialWorkspace,utilityBills:next.financialWorkspace.utilityBills.map(item=>item.id===bill.id?updatedBill:item)}};
  return appendAudit(next,"utility-bill-payment","utilityBills",bill.id,{requestedBillId:billId,paymentId,amountCents,remainingCents:balanceAfter});
}

export function recordProjectExpense(state,projectId,{amountCents,date,accountId,description}){
  const project=state.projects.find(p=>p.id===projectId);
  if(!project) throw new Error("Projecto não encontrado.");
  if(!state.accounts.some(a=>a.id===accountId)) throw new Error("Conta inexistente.");
  const spent=state.transactions.filter(t=>t.projectId===projectId&&t.status==="confirmed"&&t.type==="expense").reduce((n,t)=>n+t.amountCents,0);
  if(spent+amountCents>project.budgetCents) throw new Error("A despesa ultrapassa o orçamento do projecto.");
  const tx=createTransaction({id:"project-"+project.id+"-"+date+"-"+amountCents,type:"expense",status:"confirmed",amountCents,date,accountId,description:description??project.name,projectId});
  if(state.transactions.some(t=>t.id===tx.id)) throw new Error("Esta despesa já foi registada.");
  return add(state,"transactions",tx,"project-expense");
}
export function budgetUsage(budget,transactions){
  const spent=transactions.filter(t=>t.type==="expense"&&t.status==="confirmed"&&t.categoryId===budget.categoryId&&t.date.startsWith(budget.month)).reduce((n,t)=>n+t.amountCents,0);
  return {spentCents:spent,remainingCents:budget.limitCents-spent,ratio:spent/budget.limitCents,overLimit:spent>budget.limitCents};
}
export function projectUsage(project,transactions){
  const spent=transactions.filter(t=>t.projectId===project.id&&t.type==="expense"&&t.status==="confirmed").reduce((n,t)=>n+t.amountCents,0);
  return {spentCents:spent,remainingCents:Math.max(0,project.budgetCents-spent),ratio:spent/project.budgetCents};
}

export function acquireAsset(state,input){
  const asset=createAsset(input);
  if(!state.accounts.some(a=>a.id===input.accountId&&(!a.currency||a.currency===(state.settings?.currency??"BRL")))) throw new Error("Conta de aquisição inexistente ou pertencente a outro perfil monetário.");
  const tx=createTransaction({id:"asset-acquisition-"+asset.id,type:"expense",status:"confirmed",amountCents:asset.acquisitionValueCents,date:asset.acquiredAt,accountId:input.accountId,description:"Aquisição: "+asset.name,assetId:asset.id});
  return appendAudit({...state,assets:[...state.assets,asset],transactions:[...state.transactions,tx]},"asset-acquired","assets",asset.id);
}
export function revalueAsset(state,assetId,valueCents,valuationDate){
  const asset=state.assets.find(a=>a.id===assetId);
  if(!asset) throw new Error("Activo não encontrado.");
  const updated=updateAssetValuation(asset,valueCents,valuationDate);
  return appendAudit({...state,assets:state.assets.map(a=>a.id===assetId?updated:a)},"asset-revalued","assets",assetId,{valueCents,valuationDate});
}
export function assetNetWorth(assets){
  return assets.filter(a=>a.active!==false).reduce((total,a)=>total+a.currentValueCents,0);
}
