import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyState } from "../src/domain/financial-state.js";
import { addCreditCard, payCreditCard, addGoal, contributeToGoal, addRecurrence, generateRecurringTransaction, addAsset, addShoppingList, purchaseShoppingItem, addProtectionPlan, addProject, addBudget, withdrawFromGoal, purchaseOnCreditCard, recordProjectExpense, budgetUsage, projectUsage, acquireAsset, recordSubscriptionPayment } from "../src/application/advanced-commands.js";
import { cardAvailableLimit, goalProgress, assessProtection, cardStatement, updateAssetValuation } from "../src/domain/advanced-finance.js";
import { validateState, diagnoseState, parseImport, restoreBackup } from "../src/infrastructure/storage.js";
import { previewLegacyImport } from "../src/domain/legacy-import.js";

test("credit purchase liability and card bill payment share ledger without double-counting expense",()=>{
 let s=createEmptyState(); const card=addCreditCard(s,{name:"Principal",limitCents:200000,closingDay:20,dueDay:5});
 s=card; const purchase={id:"purchase1",type:"expense",status:"confirmed",amountCents:30000,date:"2026-12-01",accountId:card.creditCards[0].accountId,description:"Compra no cartão",cardId:card.creditCards[0].id};
 s={...s,transactions:[purchase]};
 assert.equal(cardAvailableLimit(card.creditCards[0],s.transactions),170000);
 s=payCreditCard(s,card.creditCards[0].id,{fromAccountId:"cash",amountCents:30000,date:"2026-12-10"});
 assert.equal(s.transactions.filter(t=>t.type==="expense").length,1);
 assert.equal(s.transactions.filter(t=>t.cardPayment).length,1);
 assert.equal(validateState(s),s);
});
test("goal contributions are internal transfers and progress is derived from ledger",()=>{
 let s=createEmptyState(); s.accounts.push({id:"reserve",name:"Reserva",type:"reserve",openingBalanceCents:0,currency:"BRL",archivedAt:null});
 s=addGoal(s,{id:"g1",name:"Laptop",targetCents:100000,reserveAccountId:"reserve"});
 s=contributeToGoal(s,"g1",{fromAccountId:"cash",amountCents:25000,date:"2026-12-01"});
 assert.equal(s.transactions[0].type,"transfer");
 assert.equal(goalProgress(s.goals[0],s.transactions).contributedCents,25000);
});
test("recurrence generation is idempotent and pending until confirmed",()=>{
 let s=createEmptyState(); s=addRecurrence(s,{id:"r1",name:"Internet",amountCents:9900,accountId:"cash",startDate:"2026-12-01",frequency:"monthly"});
 s=generateRecurringTransaction(s,"r1","2026-12-10");
 assert.equal(s.transactions[0].status,"pending");
 assert.throws(()=>generateRecurringTransaction(s,"r1","2026-12-10"),/já foi gerada/);
});
test("shopping purchase creates one expense and closes the item",()=>{
 let s=createEmptyState(); s=addShoppingList(s,{id:"list",name:"Mercado",items:[{id:"rice",name:"Arroz",quantity:2,estimatedUnitCents:5000}]});
 s=purchaseShoppingItem(s,"list","rice",{accountId:"cash",date:"2026-12-10"});
 assert.equal(s.transactions[0].amountCents,10000);
 assert.equal(s.shoppingLists[0].items[0].purchased,true);
 assert.throws(()=>purchaseShoppingItem(s,"list","rice",{accountId:"cash",date:"2026-12-10"}),/já comprado/);
});
test("assets, projects, budgets and protection plans validate and produce protection gaps",()=>{
 let s=createEmptyState(); s=addAsset(s,{name:"Notebook",acquiredAt:"2026-01-01",acquisitionValueCents:200000});
 s=addProject(s,{name:"Estudos",budgetCents:50000,startDate:"2026-12-01"});
 s=addBudget(s,{name:"Alimentação",categoryId:"food",limitCents:30000,month:"2026-12"});
 s.accounts.push({id:"reserve",name:"Reserva",type:"reserve",openingBalanceCents:10000,currency:"BRL",archivedAt:null});
 s=addProtectionPlan(s,{name:"Emergência",targetCents:60000,reserveAccountId:"reserve",monthlyEssentialCents:30000});
 assert.equal(assessProtection(s.protectionPlans[0],10000).gapCents,50000);
 assert.equal(validateState(s),s);
});
test("legacy preview imports known ledger fields and diagnoses unconvertible movements",()=>{
 const preview=previewLegacyImport({accounts:[{id:"cash",name:"Carteira",type:"cash",openingBalanceCents:0}],transactions:[{id:"a",type:"income",amountCents:1000,date:"2026-12-01",accountId:"cash"},{id:"bad",type:"unknown",amount:5,date:"x"}]});
 assert.equal(preview.summary.transactions,1);
 assert.equal(preview.issues.length,1);
 assert.equal(parseImport(preview.state).transactions.length,1);
});
test("diagnostics find possible duplicates and restore validates before writing",()=>{
 let s=createEmptyState(); const tx={id:"a",type:"income",status:"confirmed",amountCents:1000,date:"2026-12-01",accountId:"cash",description:"x"};
 s.transactions=[tx,{...tx,id:"b"}];
 assert.equal(diagnoseState(s).issues.some(x=>x.code==="possible-duplicate"),true);
 assert.throws(()=>parseImport({schemaVersion:3,accounts:[],transactions:[],settings:{},incomeSources:[],incomeOccurrences:[],commitments:[],recurrenceRules:[],creditCards:[],assets:[],budgets:[],shoppingLists:[],goals:[],projects:[],protectionPlans:[],auditLog:[]}),/Conta/);
});

test("credit card purchases are recorded as expenses and respect the available limit",()=>{
 let s=addCreditCard(createEmptyState(),{id:"c1",name:"Cartão",limitCents:50000,closingDay:20,dueDay:5});
 s=purchaseOnCreditCard(s,"c1",{amountCents:30000,date:"2026-12-01",description:"Compra"});
 assert.equal(s.transactions[0].type,"expense");
 assert.equal(s.transactions[0].accountId,s.creditCards[0].accountId);
 assert.throws(()=>purchaseOnCreditCard(s,"c1",{amountCents:25000,date:"2026-12-02"}),/limite disponível/);
});
test("project expenses are linked to the ledger and cannot exceed the project budget",()=>{
 let s=addProject(createEmptyState(),{id:"p1",name:"Curso",budgetCents:40000,startDate:"2026-12-01"});
 s=recordProjectExpense(s,"p1",{amountCents:15000,date:"2026-12-02",accountId:"cash"});
 assert.equal(projectUsage(s.projects[0],s.transactions).spentCents,15000);
 assert.throws(()=>recordProjectExpense(s,"p1",{amountCents:30000,date:"2026-12-03",accountId:"cash"}),/ultrapassa o orçamento/);
});
test("budget consumption is derived from confirmed expenses, not manually decremented",()=>{
 const budget={categoryId:"food",month:"2026-12",limitCents:20000};
 const transactions=[{type:"expense",status:"confirmed",categoryId:"food",date:"2026-12-02",amountCents:12000},{type:"expense",status:"pending",categoryId:"food",date:"2026-12-03",amountCents:9000}];
 assert.equal(budgetUsage(budget,transactions).spentCents,12000);
 assert.equal(budgetUsage(budget,transactions).remainingCents,8000);
});
test("asset acquisition creates a linked ledger expense and records the asset",()=>{
 let s=acquireAsset(createEmptyState(),{id:"pc",name:"Computador",kind:"equipment",acquiredAt:"2026-12-01",acquisitionValueCents:200000,currentValueCents:180000,accountId:"cash"});
 assert.equal(s.assets.length,1);
 assert.equal(s.transactions.length,1);
 assert.equal(s.transactions[0].assetId,"pc");
 assert.equal(s.transactions[0].type,"expense");
});

test("card statement separates monthly purchases, payments, debt and available limit",()=>{
 const card={id:"c",limitCents:100000};
 const transactions=[{cardId:"c",type:"expense",status:"confirmed",amountCents:30000,date:"2026-12-02"},{cardId:"c",type:"transfer",cardPayment:true,status:"confirmed",amountCents:10000,date:"2026-12-10"}];
 const statement=cardStatement(card,transactions,"2026-12");
 assert.equal(statement.purchasesCents,30000);
 assert.equal(statement.paymentsCents,10000);
 assert.equal(statement.outstandingCents,20000);
 assert.equal(statement.availableLimitCents,80000);
});
test("asset revaluation appends an immutable historical valuation entry",()=>{
 const original={id:"a",name:"Notebook",currentValueCents:10000};
 const updated=updateAssetValuation(original,8000,"2026-12-01");
 assert.equal(original.currentValueCents,10000);
 assert.equal(updated.currentValueCents,8000);
 assert.equal(updated.valuationHistory.length,1);
});

test("V16 backup envelope preserves and normalizes the complete nested data payload", () => {
  const legacy = {
    app: "Porquinho",
    applicationVersion: "16.0.0",
    schemaVersion: 10,
    exportedAt: "2026-12-01T12:00:00.000Z",
    data: {
      schemaVersion: 10,
      settings: {
        opening: { checking: 125000, savings: 45000 },
        salary: { label: "Salário", amountCents: 200000, payDay: 5 },
        incomeSafety: { essentialCents: 80000, reserveCents: 100000 }
      },
      categories: [{ id: "food", name: "Alimentação", subcategories: ["Mercado"] }],
      incomeSources: [{ id: "job", name: "Emprego", frequency: "monthly" }],
      transactions: [
        { id: "salary", type: "income", amountCents: 200000, date: "2026-12-05", account: "checking", description: "Salário" },
        { id: "card-buy", type: "expense", amountCents: 25000, date: "2026-12-06", account: "credit:card-1", cardId: "card-1", description: "Compra parcelada", installmentCount: 2 },
        { id: "card-payment", type: "transfer", amountCents: 25000, date: "2026-12-15", fromAccount: "checking", toAccount: "credit:card-1", description: "Pagamento da factura", cardPaymentCardId: "card-1" }
      ],
      pendingIncome: [{ id: "gift", source: "Presente", amountCents: 5000, date: "2026-12-10", status: "pending" }],
      plannedPayments: [{ id: "rent", name: "Aluguel", amountCents: 80000, dueDate: "2026-12-10" }],
      budgets: { "2026-12": { food: 50000 } },
      annualObligations: [{ id: "tax", name: "IPTU", amountCents: 12000, dueDate: "2027-01-10" }],
      advancedFinance: {
        creditCards: [{ id: "card-1", name: "Cartão principal", limitCents: 500000, closingDay: 20, dueDay: 5 }],
        utilityBills: [{ id: "power", name: "Energia", amountCents: 18000, dueDay: 10 }],
        purchasePlans: [{ id: "installment", name: "Notebook", totalCents: 300000, installmentCount: 10 }],
        incomeDelays: [{ id: "delay", sourceId: "job", amountCents: 200000, expectedDate: "2026-12-05" }],
        serviceRecords: [{ id: "service", client: "Cliente", amountCents: 15000 }],
        v12: {
          meterReadings: [{ id: "reading", utilityBillId: "power", reading: 1200 }],
          assets: [{ id: "asset", name: "Carro", acquisitionValueCents: 3000000, currentValueCents: 2500000 }],
          liabilities: [{ id: "debt", name: "Empréstimo", balanceCents: 100000 }]
        },
        v14: {
          priceHistory: [{ id: "price", productId: "rice", amountCents: 2500 }],
          productStock: [{ id: "stock", productId: "rice", quantity: 4 }]
        },
        v15: {
          budgetModes: { global: "strict" },
          retentionArchive: { months: { "2023-01": { transactions: 4 } }, recordsRemoved: 4 }
        }
      },
      figPresentation: { range: 12, activeScenario: "moderate" },
      futureUnknownLayer: { untouched: true }
    }
  };
  const preview = previewLegacyImport(legacy);
  const state = preview.state;
  assert.equal(state.schemaVersion, 4);
  assert.equal(state.transactions.length, 3);
  assert.equal(state.transactions[0].accountId, "checking");
  assert.equal(state.transactions[1].accountId, "credit:card-1");
  assert.equal(state.transactions[2].destinationAccountId, "credit:card-1");
  assert.equal(state.incomeOccurrences.length, 1);
  assert.equal(state.commitments.length, 1);
  assert.equal(state.financialWorkspace.categories.length, 1);
  assert.equal(state.financialWorkspace.annualObligations.length, 1);
  assert.equal(state.financialWorkspace.purchasePlans.length, 1);
  assert.equal(state.financialWorkspace.incomeDelays.length, 1);
  assert.equal(state.financialWorkspace.serviceRecords.length, 1);
  assert.equal(state.financialWorkspace.utilityBills.length, 1);
  assert.equal(state.financialWorkspace.meterReadings.length, 1);
  assert.equal(state.financialWorkspace.liabilities.length, 1);
  assert.equal(state.financialWorkspace.priceHistory.length, 1);
  assert.equal(state.financialWorkspace.productStock.length, 1);
  assert.equal(state.financialWorkspace.budgetModes.global, "strict");
  assert.equal(state.financialWorkspace.retentionArchive.months["2023-01"].transactions, 4);
  assert.equal(state.financialWorkspace.legacySettings.salary.payDay, 5);
  assert.equal(state.financialWorkspace.legacySource.data.futureUnknownLayer.untouched, true);
  assert.equal(state.financialWorkspace.sourceMetadata.preservedRaw, true);
  assert.doesNotThrow(() => validateState(state));
});

test("legacy salary, income safety, audit and V16 discipline modes are mapped instead of stranded in raw payload", () => {
 const preview=previewLegacyImport({
  schemaVersion:10,
  settings:{opening:{checking:100000,savings:20000},salary:{label:"Salário",amountCents:250000,payDay:5},incomeSafety:{essentialCents:80000,alternativeCents:30000,reserveCents:100000,shockPercent:60}},
  accounts:[{id:"checking",name:"Conta",type:"bank",openingBalanceCents:100000},{id:"savings",name:"Reserva",type:"savings",openingBalanceCents:20000}],
  transactions:[],
  advancedFinance:{modes:{emergency:true,reducedIncomePercent:35}},
  auditHistory:[{id:"old-audit",action:"transaction-created"}]
 });
 const state=preview.state;
 assert.equal(state.incomeSources.length,1);
 assert.equal(state.incomeSources[0].expectedAmountCents,250000);
 assert.equal(state.incomeSources[0].expectedDay,5);
 assert.equal(state.protectionPlans.length,1);
 assert.equal(state.protectionPlans[0].targetCents,240000);
 assert.equal(state.protectionPlans[0].monthlyEssentialCents,80000);
 assert.equal(state.auditLog[0].id,"old-audit");
 assert.equal(state.financialWorkspace.budgetModes.emergency,true);
 assert.equal(state.financialWorkspace.legacySource.settings.incomeSafety.shockPercent,60);
});


test("V16/V17 nested credit, meter and inventory records migrate without losing the raw source",()=>{
 const legacy={
  version:"17",
  advancedFinance:{
   v17:{
    creditCards:[{id:"legacy-card-v17",name:"Cartão legado",limitCents:500000,closingDay:10,dueDay:20,revolvingMonthlyPercent:2.5,lateFeeCents:1500}],
    meterReadings:[{id:"legacy-meter-v17",utility:"water",meterId:"water-main",previousReading:80,currentReading:95,readAt:"2026-12-01",unit:"m³"}],
    inventoryBatches:[{id:"legacy-batch-v17",productId:"rice",productName:"Arroz",batchCode:"A17",quantity:5,remaining:4,expirationDate:"2027-06-01"}],
    utilityBills:[{id:"legacy-bill-v17",provider:"Água",utility:"water",amountCents:3000,dueDate:"2026-12-10",payments:[{id:"payment-v17",amountCents:500,date:"2026-12-05"}]}],
    assets:[{id:"legacy-asset-v17",name:"Equipamento",currentValueCents:12000}]
   }
  }
 };
 const preview=previewLegacyImport(legacy);
 const state=preview.state;
 assert.equal(state.creditCards[0].revolvingMonthlyPercent,2.5);
 assert.equal(state.creditCards[0].lateFeeCents,1500);
 assert.equal(state.financialWorkspace.meterReadings[0].readingValue,95);
 assert.equal(state.financialWorkspace.meterReadings[0].previousReadingValue,80);
 assert.equal(state.financialWorkspace.meterReadings[0].consumption,15);
 assert.equal(state.financialWorkspace.inventoryBatches[0].batchCode,"A17");
 assert.equal(state.financialWorkspace.inventoryBatches[0].quantityReceived,5);
 assert.equal(state.financialWorkspace.inventoryBatches[0].quantityRemaining,4);
 assert.equal(state.financialWorkspace.inventoryBatches[0].expiryDate,"2027-06-01");
 assert.equal(state.financialWorkspace.utilityBills[0].remainingCents,2500);
 assert.equal(state.financialWorkspace.utilityBills[0].payments[0].amountCents,500);
 assert.equal(state.financialWorkspace.sourceMetadata.preservedRaw,true);
 assert.deepEqual(state.financialWorkspace.legacySource,legacy);
});

import { forecastCashFlow } from "../src/domain/operations/advanced-operations.js";
import { readFinancialProfile, updateFinancialProfile } from "../src/domain/financial-profile.js";
import { TRANSACTION_CATEGORIES, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../src/domain/finance-catalog.js";

test("global profile settings persist independently without replacing unknown values with guesses", () => {
  const initial = createEmptyState();
  const updated = updateFinancialProfile(initial, { employmentStatus:"unemployed", employmentType:"unemployed", incomeFrequency:"irregular", incomeStability:"none", householdSize:"", discipline:"emergency", financialMode:"emergency", referenceNetIncome:"", forecastMonths:"12", emergencyMonths:"6" });
  const profile = readFinancialProfile(updated);
  assert.equal(profile.employmentStatus, "unemployed");
  assert.equal(profile.householdSize, "");
  assert.equal(profile.referenceNetIncomeCents, null);
  assert.equal(profile.discipline, "emergency");
  assert.equal(updated.settings.discipline, "emergency");
  assert.equal(profile.forecastMonths, 12);
  assert.equal(profile.emergencyMonths, 6);
  assert.equal(readFinancialProfile(initial).householdSize, "");
});

test("global profile rejects invalid forecast horizons and household sizes", () => {
  const initial = createEmptyState();
  assert.throws(() => updateFinancialProfile(initial, { forecastMonths:"99" }), /Horizonte de previsão inválido/);
  assert.throws(() => updateFinancialProfile(initial, { householdSize:"0" }), /Número de pessoas inválido/);
  assert.throws(() => updateFinancialProfile(initial, { referenceNetIncome:"-1" }), /rendimento de referência/);
});

test("forecast uses a declared profile income only when confirmed income history is absent", () => {
  const state = createEmptyState();
  const projected = forecastCashFlow(state, { months:3, referenceIncomeCents:250000 });
  assert.equal(projected.incomeBasis, "profile");
  assert.equal(projected.averageIncomeCents, 250000);
  assert.equal(projected.projection.length, 3);
  state.transactions = [{ id:"confirmed-income", type:"income", status:"confirmed", amountCents:100000, date:new Date().toISOString().slice(0,10), accountId:state.accounts[0].id }];
  const historical = forecastCashFlow(state, { months:2, referenceIncomeCents:250000 });
  assert.equal(historical.incomeBasis, "history");
  assert.notEqual(historical.averageIncomeCents, 250000);
});

test("transaction categories have unique stable identifiers and cover both sides of the ledger", () => {
  assert.equal(new Set(TRANSACTION_CATEGORIES.map(([id])=>id)).size, TRANSACTION_CATEGORIES.length);
  assert.equal(EXPENSE_CATEGORIES.length, 60);
  assert.equal(INCOME_CATEGORIES.length, 15);
  assert.ok(TRANSACTION_CATEGORIES.some(([id])=>id==="other"));
  assert.ok(TRANSACTION_CATEGORIES.some(([id])=>id==="other-income"));
});

import { createTransaction } from "../src/domain/core/ledger.js";

test("ledger transactions persist validated payment methods while keeping legacy transactions compatible", () => {
  const base = { type:"expense", status:"confirmed", amountCents:1250, date:"2026-12-16", accountId:createEmptyState().accounts[0].id, description:"Compra" };
  assert.equal(createTransaction({...base,paymentMethod:"pix"}).paymentMethod,"pix");
  assert.equal(createTransaction(base).paymentMethod,null);
  assert.throws(()=>createTransaction({...base,paymentMethod:"cryptocurrency"}),/Meio de pagamento inválido/);
});

test("goal withdrawals are internal transfers that reduce goal progress without creating expenses",()=>{
  let state=createEmptyState();
  state.accounts.push({id:"reserve",name:"Reserva",type:"reserve",openingBalanceCents:0,currency:"BRL",archivedAt:null});
  state=addGoal(state,{id:"goal-resgate",name:"Viagem",targetCents:100000,reserveAccountId:"reserve"});
  state=contributeToGoal(state,"goal-resgate",{fromAccountId:"cash",amountCents:40000,date:"2026-12-01"});
  state=withdrawFromGoal(state,"goal-resgate",{toAccountId:"cash",amountCents:15000,date:"2026-12-02"});
  assert.equal(state.transactions.length,2);
  assert.ok(state.transactions.every(transaction=>transaction.type==="transfer"));
  assert.equal(state.transactions.filter(transaction=>transaction.type==="expense").length,0);
  assert.equal(goalProgress(state.goals[0],state.transactions).contributedCents,25000);
  assert.equal(goalProgress(state.goals[0],state.transactions).remainingCents,75000);
});
test("goal withdrawals cannot exceed net contributions or confirmed reserve liquidity",()=>{
  let state=createEmptyState();
  state.accounts.push({id:"reserve",name:"Reserva",type:"reserve",openingBalanceCents:0,currency:"BRL",archivedAt:null});
  state=addGoal(state,{id:"goal-safe",name:"Reserva",targetCents:100000,reserveAccountId:"reserve"});
  state=contributeToGoal(state,"goal-safe",{fromAccountId:"cash",amountCents:30000,date:"2026-12-01"});
  assert.throws(()=>withdrawFromGoal(state,"goal-safe",{toAccountId:"cash",amountCents:30001,date:"2026-12-02"}),/valor actualmente acumulado/i);
  state.transactions.push({id:"spent",type:"expense",status:"confirmed",amountCents:25000,date:"2026-12-03",accountId:"reserve"});
  assert.throws(()=>withdrawFromGoal(state,"goal-safe",{toAccountId:"cash",amountCents:10000,date:"2026-12-04"}),/saldo confirmado suficiente/i);
});

test("future-dated confirmed goal transfers do not inflate current progress",()=>{
  const goal={id:"future-goal",targetCents:100000,reserveAccountId:"reserve"};
  const transactions=[
    {id:"past",goalId:"future-goal",type:"transfer",status:"confirmed",amountCents:10000,date:"2026-12-01",accountId:"cash",destinationAccountId:"reserve"},
    {id:"future",goalId:"future-goal",type:"transfer",status:"confirmed",amountCents:90000,date:"2099-01-01",accountId:"cash",destinationAccountId:"reserve"}
  ];
  assert.equal(goalProgress(goal,transactions).contributedCents,10000);
});
test("goal contribution and withdrawal commands reject future dates for confirmed transfers",()=>{
  let state=createEmptyState();
  state.accounts.push({id:"reserve",name:"Reserva",type:"reserve",openingBalanceCents:0,currency:"BRL",archivedAt:null});
  state=addGoal(state,{id:"goal-date",name:"Meta",targetCents:100000,reserveAccountId:"reserve"});
  assert.throws(()=>contributeToGoal(state,"goal-date",{fromAccountId:"cash",amountCents:1000,date:"2099-01-01"}),/não pode estar no futuro/i);
});

test("inactive goals retain a withdrawal path for net confirmed funds",()=>{
  let state=createEmptyState();
  state.accounts.push({id:"reserve",name:"Reserva",type:"reserve",openingBalanceCents:0,currency:"BRL",archivedAt:null});
  state=addGoal(state,{id:"closed-goal",name:"Meta encerrada",targetCents:100000,reserveAccountId:"reserve"});
  state=contributeToGoal(state,"closed-goal",{fromAccountId:"cash",amountCents:20000,date:"2026-12-01"});
  state={...state,goals:state.goals.map(goal=>({...goal,active:false}))};
  state=withdrawFromGoal(state,"closed-goal",{toAccountId:"cash",amountCents:20000,date:"2026-12-02"});
  assert.equal(goalProgress(state.goals[0],state.transactions).contributedCents,0);
});

test("shopping list rejects invalid and duplicated product quantities instead of silently replacing them",()=>{
  assert.throws(()=>addShoppingList(createEmptyState(),{id:"bad-quantity",name:"Lista",items:[{id:"bad",name:"Leite",quantity:0,estimatedUnitCents:500}]}),/quantidade deve ser positiva/i);
  assert.throws(()=>addShoppingList(createEmptyState(),{id:"bad-nan",name:"Lista",items:[{id:"bad",name:"Leite",quantity:"not-a-number",estimatedUnitCents:500}]}),/quantidade deve ser positiva/i);
  assert.throws(()=>addShoppingList(createEmptyState(),{id:"bad-precision",name:"Lista",items:[{id:"bad",name:"Leite",quantity:0.12345,estimatedUnitCents:500}]}),/três casas/i);
  assert.throws(()=>addShoppingList(createEmptyState(),{id:"duplicate-ids",name:"Lista",items:[{id:"same",name:"Leite",quantity:1,estimatedUnitCents:500},{id:"same",name:"Pão",quantity:1,estimatedUnitCents:300}]}),/duplicado/i);
});
test("fractional shopping quantities round the final line total once to safe integer cents",()=>{
  let state=addShoppingList(createEmptyState(),{id:"weight-list",name:"Feira",items:[{id:"fruit",name:"Fruta",quantity:1.25,estimatedUnitCents:550}]});
  assert.equal(state.shoppingLists[0].items[0].quantity,1.25);
  state=purchaseShoppingItem(state,"weight-list","fruit",{accountId:"cash",date:"2026-12-10"});
  assert.equal(state.transactions[0].amountCents,688);
  assert.equal(Number.isSafeInteger(state.transactions[0].amountCents),true);
});
test("shopping purchase refuses credit accounts and overflowed quantity totals",()=>{
  let state=addShoppingList(createEmptyState(),{id:"credit-list",name:"Compras",items:[{id:"unit",name:"Produto",quantity:2,estimatedUnitCents:500}]});
  state.accounts.push({id:"credit-account",name:"Cartão",type:"credit",openingBalanceCents:0,currency:"BRL",archivedAt:null});
  assert.throws(()=>purchaseShoppingItem(state,"credit-list","unit",{accountId:"credit-account",date:"2026-12-10"}),/conta válida/i);
  state.shoppingLists[0].items[0].quantity=1000000;
  state.shoppingLists[0].items[0].estimatedUnitCents=Number.MAX_SAFE_INTEGER;
  assert.throws(()=>purchaseShoppingItem(state,"credit-list","unit",{accountId:"cash",date:"2026-12-10"}),/intervalo seguro/i);
});

test("shopping purchases use list-scoped transaction IDs when different lists reuse product IDs",()=>{
  let state=createEmptyState();
  state=addShoppingList(state,{id:"market-a",name:"Mercado A",items:[{id:"rice",name:"Arroz",quantity:1,estimatedUnitCents:1000}]});
  state=addShoppingList(state,{id:"market-b",name:"Mercado B",items:[{id:"rice",name:"Arroz",quantity:1,estimatedUnitCents:1200}]});
  state=purchaseShoppingItem(state,"market-a","rice",{accountId:"cash",date:"2026-12-10"});
  state=purchaseShoppingItem(state,"market-b","rice",{accountId:"cash",date:"2026-12-11"});
  assert.equal(state.transactions.length,2);
  assert.equal(new Set(state.transactions.map(transaction=>transaction.id)).size,2);
  assert.equal(state.transactions[0].id,"shopping-market-a-rice");
  assert.equal(state.transactions[1].id,"shopping-market-b-rice");
});


test("subscription payment is recorded once against its cycle and advances the renewal date", () => {
  const state=createEmptyState();
  state.financialWorkspace.subscriptions=[{
    id:"streaming",name:"Streaming service",status:"active",amountCents:2500,
    frequency:"monthly",renewalDate:"2026-12-20"
  }];
  const paid=recordSubscriptionPayment(state,"streaming",{
    accountId:"cash",date:"2026-12-23",amountCents:2500
  });
  const transaction=paid.transactions.find(item=>item.subscriptionId==="streaming");
  assert.ok(transaction);
  assert.equal(transaction.status,"confirmed");
  assert.equal(transaction.type,"expense");
  assert.equal(transaction.subscriptionCycleDate,"2026-12-20");
  assert.equal(transaction.amountCents,2500);
  assert.equal(paid.financialWorkspace.subscriptions[0].lastPaidDate,"2026-12-23");
  assert.equal(paid.financialWorkspace.subscriptions[0].renewalDate,"2027-01-23");
  assert.throws(()=>recordSubscriptionPayment(paid,"streaming",{accountId:"cash",date:"2026-12-24",amountCents:2500}),/ainda não venceu/i);
  assert.ok(paid.auditLog.some(entry=>entry.action==="subscription-payment"));
  assert.equal(state.transactions.length,0);
});
