import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyState } from "../src/domain/financial-state.js";
import { addCreditCard, addTransaction, payCreditCard, recordUtilityBillPayment } from "../src/application/advanced-commands.js";
import {
  getCardCycleStatements, applyCardFinanceCharges, rolloverOverdueUtilityBills,
  recordMeterReading, reconcileUtilityBillToMeter, receiveInventoryBatch,
  consumeInventoryFEFO, inventoryExpiryReport, reverseTransactionWithAudit,
  editTransactionWithAudit, analyseSeasonalSpending
} from "../src/domain/reconciliation.js";

function cardState(options={}) {
  let state=addCreditCard(createEmptyState(),{
    id:"card-a",name:"Cartão A",limitCents:200000,closingDay:10,dueDay:20,
    revolvingMonthlyPercent:options.rate??0,lateFeeCents:options.fee??0
  });
  return state;
}
function stateWithUtilityBill() {
  const base=createEmptyState();
  return {...base,financialWorkspace:{...base.financialWorkspace,utilityBills:[{
    id:"water-dec",utility:"water",provider:"Fornecedor de água",referenceMonth:"2026-12",
    amountCents:5000,dueDate:"2026-12-20",status:"open",payments:[]
  }]}};
}
function addCardPurchase(state,id,date,amountCents) {
  const card=state.creditCards[0];
  return addTransaction(state,{id,type:"expense",status:"confirmed",amountCents,date,accountId:card.accountId,cardId:card.id,description:id});
}

test("card statements group purchases by real closing cycle and allocate payments oldest-first",()=>{
  let state=cardState();
  state=addCardPurchase(state,"oct-cycle","2026-10-05",10000);
  state=addCardPurchase(state,"nov-cycle","2026-10-15",20000);
  let statements=getCardCycleStatements(state.creditCards[0],state.transactions);
  assert.equal(statements.length,2);
  assert.equal(statements[0].closingDate,"2026-10-10");
  assert.equal(statements[0].dueDate,"2026-10-20");
  assert.equal(statements[1].closingDate,"2026-11-10");
  state=payCreditCard(state,"card-a",{fromAccountId:"cash",amountCents:4000,date:"2026-10-21"});
  statements=getCardCycleStatements(state.creditCards[0],state.transactions);
  assert.equal(statements[0].paidCents,4000);
  assert.equal(statements[0].remainingCents,6000);
  assert.equal(statements[1].paidCents,0);
  state=payCreditCard(state,"card-a",{fromAccountId:"cash",amountCents:5000,date:"2026-10-22",statementCycleId:statements[1].id});
  statements=getCardCycleStatements(state.creditCards[0],state.transactions);
  assert.equal(statements[1].paidCents,5000);
  assert.equal(statements[1].remainingCents,15000);
});

test("card payments cannot exceed the selected statement balance",()=>{
  let state=cardState();
  state=addCardPurchase(state,"purchase","2026-10-05",10000);
  const statement=getCardCycleStatements(state.creditCards[0],state.transactions)[0];
  assert.throws(()=>payCreditCard(state,"card-a",{fromAccountId:"cash",amountCents:10001,date:"2026-10-21",statementCycleId:statement.id}),/excede/);
});

test("revolving interest compounds monthly and late fee is applied once",()=>{
  let state=cardState({rate:1,fee:500});
  state=addCardPurchase(state,"purchase","2026-10-05",10000);
  state=applyCardFinanceCharges(state,"card-a","2026-12-01");
  assert.equal(state.result.created,3);
  const statement=getCardCycleStatements(state.creditCards[0],state.transactions)[0];
  assert.equal(statement.purchasesCents,10000);
  assert.equal(statement.chargesCents,711);
  assert.equal(statement.remainingCents,10711);
  state=applyCardFinanceCharges(state,"card-a","2026-12-02");
  assert.equal(state.result.created,0);
  assert.equal(state.transactions.filter(tx=>tx.cardFinanceCharge).length,3);
});

test("credit card finance charges are not applied to statements paid before the due date",()=>{
  let state=cardState({rate:1,fee:500});
  state=addCardPurchase(state,"paid-in-full","2026-10-05",10000);
  state=payCreditCard(state,"card-a",{fromAccountId:"cash",amountCents:10000,date:"2026-10-19"});
  state=applyCardFinanceCharges(state,"card-a","2026-12-01");
  assert.equal(state.result.created,0);
  assert.equal(state.transactions.filter(tx=>tx.cardFinanceCharge).length,0);
});

test("overdue utility bill rollover carries only unpaid balance and is idempotent",()=>{
  const base=createEmptyState();
  const state={...base,financialWorkspace:{...base.financialWorkspace,utilityBills:[{
    id:"water-2026-10",utility:"water",provider:"Água",dueDate:"2026-10-10",
    amountCents:5000,payments:[{amountCents:2000,date:"2026-10-05"}],status:"partial"
  }]}};
  let next=rolloverOverdueUtilityBills(state,"2026-10-20");
  assert.equal(next.result.created,1);
  const old=next.financialWorkspace.utilityBills.find(item=>item.id==="water-2026-10");
  const carry=next.financialWorkspace.utilityBills.find(item=>item.carriedFromBillId==="water-2026-10");
  assert.equal(old.status,"rolled-over");
  assert.equal(carry.amountCents,3000);
  assert.equal(carry.dueDate,"2026-11-10");
  next=rolloverOverdueUtilityBills(next,"2026-10-21");
  assert.equal(next.result.created,0);
  assert.equal(next.financialWorkspace.utilityBills.length,2);
});

test("overdue utility rollover catches up month by month and payments follow the active cycle",()=>{
  const base=createEmptyState();
  const state={...base,financialWorkspace:{...base.financialWorkspace,utilityBills:[{
    id:"electricity-oct",utility:"electricity",provider:"Energia",dueDate:"2026-10-10",
    referenceMonth:"2026-10",amountCents:8000,payments:[],status:"open"
  }]}};
  let next=rolloverOverdueUtilityBills(state,"2026-12-20");
  assert.equal(next.result.created,3);
  const chain=next.financialWorkspace.utilityBills;
  const active=chain.find(item=>item.dueDate==="2027-01-10");
  assert.ok(active);
  assert.equal(active.amountCents,8000);
  next=recordUtilityBillPayment(next,"electricity-oct",{amountCents:3000,date:"2026-12-21",accountId:"cash"});
  const paidCycle=next.financialWorkspace.utilityBills.find(item=>item.id===active.id);
  assert.equal(paidCycle.paidCents,3000);
  assert.equal(paidCycle.remainingCents,5000);
  assert.equal(next.transactions.at(-1).utilityBillId,active.id);
});

test("reversing a payment from a closed bill cycle restores the active carried-forward balance",()=>{
  let state=recordUtilityBillPayment(stateWithUtilityBill(),"water-dec",{amountCents:2000,date:"2026-12-05",accountId:"cash"});
  const payment=state.transactions[0];
  state=rolloverOverdueUtilityBills(state,"2026-12-21");
  const original=state.financialWorkspace.utilityBills.find(item=>item.id==="water-dec");
  const active=state.financialWorkspace.utilityBills.find(item=>item.id===original.rolledOverTo);
  assert.equal(active.amountCents,3000);
  state=reverseTransactionWithAudit(state,payment.id,"Comprovativo anulado após fecho");
  const updated=state.financialWorkspace.utilityBills.find(item=>item.id===active.id);
  assert.equal(updated.amountCents,5000);
  assert.equal(updated.remainingCents,5000);
});

test("editing a historical bill payment adjusts the active carried-forward balance",()=>{
  let state=recordUtilityBillPayment(stateWithUtilityBill(),"water-dec",{amountCents:2000,date:"2026-12-05",accountId:"cash"});
  const payment=state.transactions[0];
  state=rolloverOverdueUtilityBills(state,"2026-12-21");
  const original=state.financialWorkspace.utilityBills.find(item=>item.id==="water-dec");
  const activeId=original.rolledOverTo;
  state=editTransactionWithAudit(state,payment.id,{amountCents:1000,description:"Pagamento histórico corrigido"},"Comprovativo confirma valor menor");
  const active=state.financialWorkspace.utilityBills.find(item=>item.id===activeId);
  assert.equal(active.amountCents,4000);
  assert.equal(active.remainingCents,4000);
});

test("meter readings calculate consumption and reject duplicate or decreasing readings",()=>{
  let state=createEmptyState();
  state=recordMeterReading(state,{utility:"electricity",meterId:"house-1",readingValue:100,readingDate:"2026-10-01",unit:"kWh",unitPriceCents:80,fixedChargesCents:500});
  state=recordMeterReading(state,{utility:"electricity",meterId:"house-1",readingValue:145,readingDate:"2026-11-01",unit:"kWh",unitPriceCents:80,fixedChargesCents:500});
  const reading=state.result;
  assert.equal(reading.consumption,45);
  assert.equal(reading.estimatedTotalCents,4100);
  assert.throws(()=>recordMeterReading(state,{utility:"electricity",meterId:"house-1",readingValue:150,readingDate:"2026-11-01"}),/Já existe/);
  assert.throws(()=>recordMeterReading(state,{utility:"electricity",meterId:"house-1",readingValue:120,readingDate:"2026-12-01"}),/inferior/);
});

test("utility bill reconciliation records matched or mismatched meter comparison",()=>{
  const base=createEmptyState();
  let state={...base,financialWorkspace:{...base.financialWorkspace,
    utilityBills:[{id:"bill",utility:"water",provider:"Saneamento"}],
    meterReadings:[{id:"reading",utility:"water",consumption:12,estimatedTotalCents:2400}]
  }};
  state=reconcileUtilityBillToMeter(state,"bill","reading",{billedConsumption:12,billedAmountCents:2450,toleranceCents:100});
  assert.equal(state.result.status,"matched");
  state=reconcileUtilityBillToMeter(state,"bill","reading",{billedConsumption:14,billedAmountCents:3000,toleranceCents:100});
  assert.equal(state.result.status,"mismatch");
});

test("inventory receives batches, consumes earliest expiry first and excludes expired lots",()=>{
  let state=createEmptyState();
  state=receiveInventoryBatch(state,{productId:"rice",productName:"Arroz",batchCode:"L2",quantity:4,unit:"kg",receivedDate:"2026-10-01",expiryDate:"2027-02-01",unitCostCents:500,accountId:"cash"});
  state=receiveInventoryBatch(state,{productId:"rice",productName:"Arroz",batchCode:"L1",quantity:3,unit:"kg",receivedDate:"2026-10-02",expiryDate:"2026-12-20",unitCostCents:550,accountId:"cash"});
  state=consumeInventoryFEFO(state,{productId:"rice",quantity:4,date:"2026-11-01"});
  const batches=state.financialWorkspace.inventoryBatches;
  assert.equal(batches.find(item=>item.batchCode==="L1").quantityRemaining,0);
  assert.equal(batches.find(item=>item.batchCode==="L2").quantityRemaining,3);
  assert.deepEqual(state.result.allocations.map(item=>item.batchCode),["L1","L2"]);
  assert.equal(inventoryExpiryReport(batches,"2026-12-01",30).find(item=>item.batchCode==="L2").expiryState,"valid");
  assert.throws(()=>receiveInventoryBatch(state,{productId:"rice",productName:"Arroz",batchCode:"L2",quantity:1,receivedDate:"2026-10-01",expiryDate:"2027-02-01",unitCostCents:100,accountId:"cash"}),/já está cadastrado/);
});

test("transaction reversal and edit preserve immutable audit snapshots",()=>{
  let state=createEmptyState();
  state=addTransaction(state,{id:"expense",type:"expense",status:"confirmed",amountCents:5000,date:"2026-10-01",accountId:"cash",description:"Original"});
  state=editTransactionWithAudit(state,"expense",{amountCents:4500,description:"Corrigida"},"Valor lançado errado");
  const original=state.transactions.find(tx=>tx.id==="expense");
  const replacement=state.transactions.find(tx=>tx.replacesTransactionId==="expense");
  assert.equal(original.status,"cancelled");
  assert.equal(replacement.amountCents,4500);
  assert.equal(state.auditLog.at(-1).action,"transaction-edited");
  state=reverseTransactionWithAudit(state,replacement.id,"Compra cancelada");
  assert.equal(state.transactions.find(tx=>tx.id===replacement.id).status,"cancelled");
  assert.equal(state.auditLog.at(-1).action,"transaction-reversed");
  assert.throws(()=>reverseTransactionWithAudit(state,replacement.id,"Duplicada"),/já foi revertida/);
});

test("reversing a utility payment restores the bill balance and keeps its audit trail",()=>{
  const initial=stateWithUtilityBill();
  initial.financialWorkspace.utilityBills[0].dueDate="2026-12-30";
  let state=recordUtilityBillPayment(initial,"water-dec",{amountCents:2000,date:"2026-12-16",accountId:"cash"});
  const payment=state.transactions[0];
  state=reverseTransactionWithAudit(state,payment.id,"Pagamento lançado na factura errada");
  const bill=state.financialWorkspace.utilityBills[0];
  assert.equal(bill.paidCents,0);
  assert.equal(bill.remainingCents,5000);
  assert.equal(bill.status,"open");
  assert.equal(bill.payments[0].status,"reversed");
  assert.equal(state.transactions[0].status,"cancelled");
});

test("editing a utility payment updates the linked bill amount and transaction reference",()=>{
  let state=recordUtilityBillPayment(stateWithUtilityBill(),"water-dec",{amountCents:2000,date:"2026-12-16",accountId:"cash"});
  const original=state.transactions[0];
  state=editTransactionWithAudit(state,original.id,{amountCents:2500,description:"Pagamento corrigido"},"Valor corrigido pelo comprovativo");
  const bill=state.financialWorkspace.utilityBills[0];
  const replacement=state.transactions.find(tx=>tx.replacesTransactionId===original.id);
  assert.equal(bill.paidCents,2500);
  assert.equal(bill.remainingCents,2500);
  assert.equal(bill.payments[0].transactionId,replacement.id);
  assert.equal(bill.payments[0].amountCents,2500);
});

test("reversing an unused inventory purchase closes its batch; consumed batches are protected",()=>{
  let state=receiveInventoryBatch(createEmptyState(),{productId:"beans",productName:"Feijão",batchCode:"B-1",quantity:5,receivedDate:"2026-12-01",expiryDate:"2027-12-01",unitCostCents:100,accountId:"cash"});
  const transaction=state.transactions[0];
  state=reverseTransactionWithAudit(state,transaction.id,"Compra cancelada pelo fornecedor");
  assert.equal(state.financialWorkspace.inventoryBatches[0].status,"reversed");
  assert.equal(state.financialWorkspace.inventoryBatches[0].quantityRemaining,0);
  let consumed=receiveInventoryBatch(createEmptyState(),{productId:"beans",productName:"Feijão",batchCode:"B-2",quantity:5,receivedDate:"2026-12-01",expiryDate:"2027-12-01",unitCostCents:100,accountId:"cash"});
  consumed=consumeInventoryFEFO(consumed,{productId:"beans",quantity:1,date:"2026-12-02"});
  assert.throws(()=>reverseTransactionWithAudit(consumed,consumed.transactions[0].id,"Reverter lote consumido"),/consumo registado/);
});

test("seasonal spending returns calendar-month averages and descriptive intervals",()=>{
  const transactions=[];
  for(let year=2024;year<=2026;year++){
    transactions.push({id:"jan-"+year,type:"expense",status:"confirmed",amountCents:10000+(year-2024)*1000,date:year+"-01-15",accountId:"cash"});
    transactions.push({id:"feb-"+year,type:"expense",status:"confirmed",amountCents:20000,date:year+"-02-15",accountId:"cash"});
  }
  transactions.push({id:"pending",type:"expense",status:"pending",amountCents:999999,date:"2026-01-10",accountId:"cash"});
  const result=analyseSeasonalSpending(transactions,{throughMonth:"2026-12",months:36});
  assert.equal(result.seasonality[0].samples,3);
  assert.equal(result.seasonality[0].meanCents,11000);
  assert.equal(result.seasonality[0].sufficientSamples,true);
  assert.equal(result.seasonality[1].meanCents,20000);
  assert.equal(result.confidence,"insufficient");
  assert.match(result.method,/descritivo/);
});
