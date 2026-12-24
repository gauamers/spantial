import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyState } from "../src/domain/financial-state.js";
import { addCreditCard, addRecurrence } from "../src/application/advanced-commands.js";
import { listDueRecurrenceDates, generateAllDueRecurrences, createInstallmentPlan, recordStockMovement, stockPosition, forecastCashFlow } from "../src/domain/advanced-operations.js";
import { cardCycleForDate, cardStatementForDate, cardAvailableLimit } from "../src/domain/advanced-finance.js";

test("monthly recurrence generation catches every missed period without month-end drift", () => {
  let state = addRecurrence(createEmptyState(), { id:"rent",name:"Aluguel",amountCents:90000,accountId:"cash",startDate:"2026-01-31",frequency:"monthly" });
  assert.deepEqual(listDueRecurrenceDates(state.recurrenceRules[0],"2026-04-30"),["2026-01-31","2026-02-28","2026-03-31","2026-04-30"]);
  state=generateAllDueRecurrences(state,"2026-04-30");
  assert.equal(state.result.generated,4);
  assert.ok(state.transactions.every(tx=>tx.status==="pending"));
  state=generateAllDueRecurrences(state,"2026-04-30");
  assert.equal(state.result.generated,0);
  assert.equal(state.transactions.length,4);
});
test("recurrence generation respects end date and future periods",()=>{
 const rule={id:"r",name:"Internet",active:true,startDate:"2026-12-10",endDate:"2027-01-10",frequency:"monthly"};
 assert.deepEqual(listDueRecurrenceDates(rule,"2027-06-01"),["2026-12-10","2027-01-10"]);
});
test("installment plans split total with exact cent remainder and create pending ledger entries",()=>{
 let state=addCreditCard(createEmptyState(),{id:"card",name:"Principal",limitCents:1000000,closingDay:20,dueDay:5});
 state=createInstallmentPlan(state,{id:"plan",cardId:"card",description:"Computador",totalCents:100001,installmentCount:3,monthlyInterestPercent:1,firstDueDate:"2026-12-31"});
 const rows=state.transactions.filter(tx=>tx.installmentPlanId==="plan");
 assert.equal(rows.length,3);
 assert.deepEqual(rows.map(tx=>tx.amountCents),[34334,34334,34333]);
 assert.deepEqual(rows.map(tx=>tx.date),["2026-12-31","2027-01-31","2027-02-28"]);
 assert.ok(rows.every(tx=>tx.status==="pending"));
 assert.equal(rows.reduce((sum,tx)=>sum+tx.amountCents,0),103001);
 assert.equal(state.financialWorkspace.purchasePlans[0].transactionIds.length,3);
});
test("installment plan refuses to exceed card limit and rejects invalid interest",()=>{
 const state=addCreditCard(createEmptyState(),{id:"card",name:"Principal",limitCents:50000,closingDay:20,dueDay:5});
 assert.throws(()=>createInstallmentPlan(state,{cardId:"card",description:"TV",totalCents:60000,installmentCount:6,firstDueDate:"2026-12-20"}),/limite disponível/);
 assert.throws(()=>createInstallmentPlan(state,{cardId:"card",description:"TV",totalCents:10000,installmentCount:2,monthlyInterestPercent:-1,firstDueDate:"2026-12-20"}),/taxa mensal/);
});
test("stock purchases create ledger expense and price history, consumption cannot make stock negative",()=>{
 let state=createEmptyState();
 state=recordStockMovement(state,{productId:"rice",productName:"Arroz",quantity:4,movement:"purchase",minimumQuantity:1,unit:"kg",date:"2026-12-10",unitPriceCents:550,store:"Mercado",accountId:"cash"});
 assert.equal(stockPosition(state.financialWorkspace.productStock,"rice").quantity,4);
 assert.equal(state.transactions[0].amountCents,2200);
 assert.equal(state.financialWorkspace.priceHistory.length,1);
 state=recordStockMovement(state,{productId:"rice",productName:"Arroz",quantity:3,movement:"consumption",minimumQuantity:1,unit:"kg",date:"2026-12-12"});
 assert.equal(stockPosition(state.financialWorkspace.productStock,"rice").quantity,1);
 assert.equal(stockPosition(state.financialWorkspace.productStock,"rice").needsRestock,true);
 assert.throws(()=>recordStockMovement(state,{productId:"rice",productName:"Arroz",quantity:2,movement:"consumption",date:"2026-12-13"}),/stock negativo/);
});
test("forecast excludes pending transactions and transfers and reports limited evidence",()=>{
 const state=createEmptyState();
 state.transactions=[
 {id:"a",type:"income",status:"confirmed",amountCents:100000,date:"2026-12-01",accountId:"cash"},
 {id:"b",type:"expense",status:"confirmed",amountCents:30000,date:"2026-12-02",accountId:"cash"},
 {id:"c",type:"income",status:"pending",amountCents:900000,date:"2026-12-03",accountId:"cash"},
 {id:"d",type:"transfer",status:"confirmed",amountCents:500000,date:"2026-12-04",accountId:"cash",destinationAccountId:"cash2"}];
 const result=forecastCashFlow(state,{months:3,incomePercent:-10,expensePercent:20});
 assert.equal(result.projection.length,3);
 assert.equal(result.confidence,"insufficient");
 assert.equal(result.averageIncomeCents,Math.round(100000/6));
 assert.equal(result.averageExpenseCents,Math.round(30000/6));
});

test("card cycle calculates closing and due dates and holds capacity for future instalments", () => {
 const card={id:"c",closingDay:20,dueDay:5,limitCents:100000};
 assert.deepEqual(cardCycleForDate(card,"2026-12-20"),{startDate:"2026-11-21",closingDate:"2026-12-20",dueDate:"2027-01-05"});
 assert.deepEqual(cardCycleForDate(card,"2026-12-21"),{startDate:"2026-12-21",closingDate:"2027-01-20",dueDate:"2027-02-05"});
 const tx=[{cardId:"c",type:"expense",status:"pending",installmentPlanId:"p",amountCents:25000,date:"2027-01-05"}];
 assert.equal(cardAvailableLimit(card,tx),75000);
 assert.equal(cardStatementForDate(card,[], "2026-12-01").purchasesCents,0);
});


test("cash-flow forecast excludes confirmed movements dated after its reference date",()=>{
 const state=createEmptyState();
 state.transactions=[
  {id:"past-income",type:"income",status:"confirmed",amountCents:100000,date:"2026-12-02",accountId:"cash"},
  {id:"future-income",type:"income",status:"confirmed",amountCents:900000,date:"2026-12-21",accountId:"cash"},
  {id:"future-expense",type:"expense",status:"confirmed",amountCents:700000,date:"2026-12-22",accountId:"cash"}
 ];
 const result=forecastCashFlow(state,{months:2,asOf:"2026-12-20"});
 const december=result.history.find(row=>row.month==="2026-12");
 assert.equal(december.incomeCents,100000);
 assert.equal(december.expenseCents,0);
 assert.equal(result.asOf,"2026-12-20");
 assert.equal(result.projection[0].month,"2027-01");
 assert.equal(result.projection[0].projectedBalanceCents - result.projection[0].netCents,100000);
});

test("cash-flow forecast rejects invalid reference dates and unsafe aggregate overflow",()=>{
 const state=createEmptyState();
 assert.throws(()=>forecastCashFlow(state,{asOf:"2026-02-30"}),/referência/i);
 state.transactions=[
  {id:"a",type:"income",status:"confirmed",amountCents:Number.MAX_SAFE_INTEGER,date:"2026-12-01",accountId:"cash"},
  {id:"b",type:"income",status:"confirmed",amountCents:1,date:"2026-12-02",accountId:"cash"}
 ];
 assert.throws(()=>forecastCashFlow(state,{asOf:"2026-12-20"}),/inteiro seguro/i);
});

test("cash-flow forecast derives opening liquidity from ledger entries only through the reference date",()=>{
 const state=createEmptyState();
 state.transactions=[
  {id:"income",type:"income",status:"confirmed",amountCents:50000,date:"2026-12-01",accountId:"cash"},
  {id:"future",type:"income",status:"confirmed",amountCents:90000,date:"2026-12-25",accountId:"cash"},
  {id:"pending",type:"expense",status:"pending",amountCents:10000,date:"2026-12-10",accountId:"cash"}
 ];
 const result=forecastCashFlow(state,{months:1,asOf:"2026-12-20"});
 assert.equal(result.projection[0].projectedBalanceCents - result.projection[0].netCents,40000);
});


test("installment capacity is released by confirmed card payments before a new plan",()=>{
 let state=addCreditCard(createEmptyState(),{id:"paid-card",name:"Cartão",limitCents:100000,closingDay:20,dueDay:5});
 const accountId=state.creditCards[0].accountId;
 state.transactions=[
  {id:"purchase",type:"expense",status:"confirmed",amountCents:80000,date:"2026-12-01",accountId,cardId:"paid-card"},
  {id:"payment",type:"transfer",status:"confirmed",amountCents:60000,date:"2026-12-10",accountId:"cash",destinationAccountId:accountId,cardId:"paid-card",cardPayment:true}
 ];
 state=createInstallmentPlan(state,{id:"new-plan",cardId:"paid-card",description:"Compra nova",totalCents:70000,installmentCount:2,firstDueDate:"2027-01-05"});
 assert.equal(state.financialWorkspace.purchasePlans.at(-1).id,"new-plan");
});

test("installment plans reject unsafe totals, blank descriptions and duplicate identifiers",()=>{
 const state=addCreditCard(createEmptyState(),{id:"safe-card",name:"Cartão",limitCents:Number.MAX_SAFE_INTEGER,closingDay:20,dueDay:5});
 assert.throws(()=>createInstallmentPlan(state,{id:"huge",cardId:"safe-card",description:"Excesso",totalCents:Number.MAX_SAFE_INTEGER,installmentCount:60,monthlyInterestPercent:100,firstDueDate:"2027-01-05"}),/inteiro seguro/i);
 assert.throws(()=>createInstallmentPlan(state,{id:"blank",cardId:"safe-card",description:"  ",totalCents:1000,installmentCount:2,firstDueDate:"2027-01-05"}),/descrição/i);
 const once=createInstallmentPlan(state,{id:"unique",cardId:"safe-card",description:"Plano",totalCents:1000,installmentCount:2,firstDueDate:"2027-01-05"});
 assert.throws(()=>createInstallmentPlan(once,{id:"unique",cardId:"safe-card",description:"Outro",totalCents:1000,installmentCount:2,firstDueDate:"2027-01-05"}),/identificador/i);
});


test("cash-flow forecast joins scheduled income, recurring rules, open commitments, and pending ledger entries without double-counting", () => {
  const state=createEmptyState();
  state.incomeSources=[{
    id:"salary",name:"Salary",active:true,frequency:"monthly",
    expectedDay:10,expectedAmountCents:120000,accountId:"cash"
  }];
  state.incomeOccurrences=[{
    id:"bonus",sourceId:"salary",expectedDate:"2027-01-20",
    amountCents:50000,status:"forecast",transactionId:null
  }];
  state.recurrenceRules=[{
    id:"internet",name:"Internet",active:true,type:"expense",amountCents:5000,
    accountId:"cash",frequency:"monthly",startDate:"2026-12-15",endDate:null
  }];
  state.commitments=[{
    id:"rent",name:"Rent",status:"open",active:true,frequency:"monthly",
    amountCents:60000,dueDate:"2027-01-05",accountId:"cash",categoryId:"housing",transactionId:null
  }];
  state.transactions=[
    {id:"salary-history",type:"income",status:"confirmed",amountCents:120000,date:"2026-11-10",accountId:"cash",sourceId:"salary"},
    {id:"pending-instalment",type:"expense",status:"pending",amountCents:10000,date:"2027-02-02",accountId:"cash",installmentPlanId:"laptop"}
  ];

  const result=forecastCashFlow(state,{months:2,asOf:"2026-12-20"});
  const january=result.projection[0];
  const february=result.projection[1];

  assert.equal(result.carryForward.incomeCents,120000);
  assert.equal(january.scheduledIncomeCents,50000);
  assert.equal(january.scheduledExpenseCents,65000);
  assert.equal(january.scheduledEventCount,3);
  assert.equal(february.scheduledIncomeCents,120000);
  assert.equal(february.scheduledExpenseCents,75000);
  assert.equal(february.scheduledEventCount,4);
  assert.equal(result.scheduledEvents.filter(event=>event.source==="income-source").length,2);
  assert.equal(result.scheduledEvents.filter(event=>event.source==="income-occurrence").length,1);
  assert.equal(result.scheduledEvents.filter(event=>event.source==="commitment").length,2);
  assert.equal(result.scheduledEvents.filter(event=>event.source==="recurrence-rule").length,3);
  assert.equal(result.scheduledEvents.filter(event=>event.source==="pending-transaction").length,1);
});

test("credit-card settlement accounts inherit the current BRL or CAD financial profile", () => {
  const brl=addCreditCard(createEmptyState({currency:"BRL"}),{
    id:"brl-card",name:"BRL card",limitCents:100000,closingDay:20,dueDay:5
  });
  const cad=addCreditCard(createEmptyState({currency:"CAD"}),{
    id:"cad-card",name:"CAD card",limitCents:100000,closingDay:20,dueDay:5
  });
  assert.equal(brl.accounts.find(account=>account.id===brl.creditCards[0].accountId).currency,"BRL");
  assert.equal(cad.accounts.find(account=>account.id===cad.creditCards[0].accountId).currency,"CAD");
});


test("household bill forecast uses only the unpaid balance and avoids duplicating pending bill payments", () => {
  const state=createEmptyState();
  state.financialWorkspace.utilityBills=[{
    id:"electricity-dec",utility:"electricity",provider:"Power company",
    amountCents:5000,actualAmountCents:5000,paidCents:0,remainingCents:5000,
    dueDate:"2026-12-22",status:"open",payments:[]
  }];
  state.transactions=[{
    id:"electricity-pending-payment",type:"expense",status:"pending",amountCents:2000,
    date:"2026-12-22",accountId:"cash",utilityBillId:"electricity-dec"
  }];
  const result=forecastCashFlow(state,{months:1,asOf:"2026-12-20"});
  assert.equal(result.carryForward.expenseCents,5000);
  assert.equal(result.scheduledEvents.filter(event=>event.source==="utility-bill").length,1);
  assert.equal(result.scheduledEvents.find(event=>event.source==="utility-bill").amountCents,3000);
  assert.equal(result.scheduledEvents.filter(event=>event.source==="pending-transaction").length,1);
});


test("forecast carries overdue pending entries forward and includes the next payday later this month", () => {
  const state=createEmptyState();
  state.incomeSources=[{
    id:"payday",name:"Salary",active:true,frequency:"monthly",
    expectedDay:25,expectedAmountCents:150000,accountId:"cash"
  }];
  state.transactions=[{
    id:"overdue-pending-bill",type:"expense",status:"pending",amountCents:12000,
    date:"2026-12-15",accountId:"cash",description:"Overdue bill"
  }];
  const result=forecastCashFlow(state,{months:2,asOf:"2026-12-20"});
  const overdue=result.scheduledEvents.find(event=>event.source==="pending-transaction");
  const payday=result.scheduledEvents.find(event=>event.source==="income-source"&&event.date==="2026-12-25");
  assert.ok(overdue);
  assert.equal(overdue.overdue,true);
  assert.equal(overdue.effectiveDate,"2026-12-21");
  assert.ok(payday);
  assert.equal(result.carryForward.expenseCents,12000);
  assert.equal(result.carryForward.incomeCents,150000);
  assert.equal(result.projection[0].month,"2027-01");
});


test("identical scheduled obligations remain separate when they belong to different records", () => {
  const state=createEmptyState();
  state.commitments=[
    {id:"water-bill",name:"Household bill",amountCents:4000,dueDate:"2026-12-25",status:"open"},
    {id:"phone-bill",name:"Household bill",amountCents:4000,dueDate:"2026-12-25",status:"open"}
  ];
  const result=forecastCashFlow(state,{months:1,asOf:"2026-12-20"});
  const obligations=result.scheduledEvents.filter(event=>event.source==="commitment");
  assert.equal(obligations.length,2);
  assert.equal(result.carryForward.expenseCents,8000);
});



test("a scheduled utility bill replaces the historical utility-bill run rate instead of being counted twice", () => {
  const state=createEmptyState();
  for (const month of ["2026-06","2026-07","2026-08","2026-09","2026-10","2026-11"]) {
    state.transactions.push(
      {id:"utility-"+month,type:"expense",status:"confirmed",amountCents:5000,date:month+"-10",accountId:"cash",categoryId:"utilities",utilityBillId:"bill-"+month},
      {id:"other-"+month,type:"expense",status:"confirmed",amountCents:10000,date:month+"-12",accountId:"cash",categoryId:"household"}
    );
  }
  state.financialWorkspace.utilityBills=[{
    id:"utility-jan",utility:"electricity",provider:"Power company",
    amountCents:6000,remainingCents:6000,dueDate:"2027-01-15",status:"open",payments:[]
  }];
  const result=forecastCashFlow(state,{months:1,asOf:"2026-12-20"});
  const january=result.projection[0];
  assert.equal(result.averageExpenseCents,15000);
  assert.equal(result.averageUtilityBillExpenseCents,5000);
  assert.equal(january.baselineExpenseCents,10000);
  assert.equal(january.scheduledUtilityBillExpenseCents,6000);
  assert.equal(january.expenseCents,16000);
});

test("active subscription renewals join the cash-flow forecast and linked paid cycles are not projected twice", () => {
  const state=createEmptyState();
  state.financialWorkspace.subscriptions=[{
    id:"streaming",name:"Streaming service",status:"active",amountCents:2500,
    frequency:"monthly",renewalDate:"2026-12-20"
  }];
  const beforePayment=forecastCashFlow(state,{months:2,asOf:"2026-12-20"});
  assert.equal(beforePayment.carryForward.expenseCents,2500);
  assert.ok(beforePayment.scheduledEvents.some(event=>event.source==="subscription"&&event.date==="2026-12-20"));
  state.transactions=[{
    id:"subscription-payment",type:"expense",status:"confirmed",amountCents:2500,
    date:"2026-12-20",accountId:"cash",subscriptionId:"streaming",
    subscriptionCycleDate:"2026-12-20"
  }];
  const afterPayment=forecastCashFlow(state,{months:2,asOf:"2026-12-20"});
  assert.equal(afterPayment.scheduledEvents.some(event=>event.source==="subscription"&&event.date==="2026-12-20"),false);
  assert.equal(afterPayment.scheduledEvents.filter(event=>event.source==="subscription").length,2);
  assert.equal(afterPayment.excludedRecurringHistoryCents,2500);
});


test("incomplete recurring income metadata does not erase confirmed history and partial current month is excluded from the baseline", () => {
  const state=createEmptyState();
  state.incomeSources=[{
    id:"job",name:"Job",active:true,frequency:"monthly",
    expectedAmountCents:null,expectedDay:null
  }];
  state.transactions=[];
  for (const month of ["2026-06","2026-07","2026-08","2026-09","2026-10","2026-11"]) {
    state.transactions.push({
      id:"salary-"+month,type:"income",status:"confirmed",
      amountCents:100000,date:month+"-10",accountId:"cash",sourceId:"job"
    });
  }
  state.transactions.push({
    id:"partial-current-month",type:"income",status:"confirmed",
    amountCents:10000,date:"2026-12-10",accountId:"cash",sourceId:"job"
  });
  const result=forecastCashFlow(state,{months:1,asOf:"2026-12-20"});
  assert.equal(result.incomeBasis,"history");
  assert.equal(result.averageIncomeCents,100000);
  assert.equal(result.sampleMonths,6);
  assert.equal(result.scheduledEvents.some(event=>event.source==="income-source"),false);
});


test("separate expected receipts from the same source on the same date remain separate forecast events", () => {
  const state=createEmptyState();
  state.incomeSources=[{id:"freelance",name:"Freelance work",active:true,frequency:"irregular"}];
  state.incomeOccurrences=[
    {id:"project-a",sourceId:"freelance",expectedDate:"2026-12-26",amountCents:15000,status:"forecast",transactionId:null},
    {id:"project-b",sourceId:"freelance",expectedDate:"2026-12-26",amountCents:15000,status:"forecast",transactionId:null}
  ];
  const result=forecastCashFlow(state,{months:1,asOf:"2026-12-20"});
  const occurrences=result.scheduledEvents.filter(event=>event.source==="income-occurrence");
  assert.equal(occurrences.length,2);
  assert.equal(result.carryForward.incomeCents,30000);
});


test("cancelled source-linked transactions do not suppress expected recurring income", () => {
  const state=createEmptyState();
  state.incomeSources=[{
    id:"payday",name:"Salary",active:true,frequency:"monthly",
    expectedDay:25,expectedAmountCents:150000,accountId:"cash"
  }];
  state.transactions=[{
    id:"cancelled-payday",type:"income",status:"cancelled",amountCents:150000,
    date:"2026-12-25",accountId:"cash",sourceId:"payday"
  }];
  const result=forecastCashFlow(state,{months:1,asOf:"2026-12-20"});
  assert.ok(result.scheduledEvents.some(event=>event.source==="income-source"&&event.date==="2026-12-25"));
});


test("cash-flow forecast excludes accounts and transactions from another currency profile", () => {
  const state=createEmptyState({currency:"BRL"});
  state.accounts.push({
    id:"cad-bank",name:"Canadian account",type:"bank",
    openingBalanceCents:500000,currency:"CAD",archivedAt:null
  });
  state.transactions=[
    {id:"brl-expense",type:"expense",status:"confirmed",amountCents:10000,date:"2026-11-10",accountId:"cash"},
    {id:"cad-income",type:"income",status:"confirmed",amountCents:900000,date:"2026-11-10",accountId:"cad-bank"}
  ];
  const result=forecastCashFlow(state,{months:1,asOf:"2026-12-20"});
  assert.equal(result.openingBalanceCents,-10000);
  assert.equal(result.history.at(-2).incomeCents,0);
  assert.equal(result.history.at(-2).expenseCents,10000);
  assert.equal(result.averageIncomeCents,0);
});


test("scheduled income tied to an account in another currency profile is not projected", () => {
  const state=createEmptyState({currency:"BRL"});
  state.accounts.push({
    id:"cad-bank",name:"Canadian account",type:"bank",
    openingBalanceCents:0,currency:"CAD",archivedAt:null
  });
  state.incomeSources=[{
    id:"cad-payday",name:"Canadian salary",active:true,frequency:"monthly",
    expectedDay:25,expectedAmountCents:250000,accountId:"cad-bank"
  }];
  const result=forecastCashFlow(state,{months:1,asOf:"2026-12-20"});
  assert.equal(result.scheduledEvents.some(event=>event.source==="income-source"&&event.sourceId==="cad-payday"),false);
});
