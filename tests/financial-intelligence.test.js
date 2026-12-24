import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyState } from "../src/domain/financial-state.js";
import { buildFinancialIntelligence } from "../src/domain/analytics/financial-intelligence.js";

test("financial intelligence reconciles the ledger, card debt, budgets, reserves, and forecast", () => {
  const state=createEmptyState();
  state.accounts.push(
    {id:"reserve",name:"Emergency reserve",type:"reserve",openingBalanceCents:20000,currency:"BRL",archivedAt:null},
    {id:"card-liability",name:"Credit card",type:"credit",openingBalanceCents:0,currency:"BRL",archivedAt:null}
  );
  state.transactions=[
    {id:"pay",type:"income",status:"confirmed",amountCents:100000,date:"2026-12-05",accountId:"cash"},
    {id:"groceries",type:"expense",status:"confirmed",amountCents:45000,date:"2026-12-10",accountId:"cash",categoryId:"groceries"},
    {id:"card-purchase",type:"expense",status:"confirmed",amountCents:15000,date:"2026-12-12",accountId:"card-liability",categoryId:"transport"}
  ];
  state.budgets=[{
    id:"food-budget",name:"Groceries",categoryId:"groceries",limitCents:30000,month:"2026-12",active:true
  }];
  state.assets=[{id:"car",name:"Car",currentValueCents:500000}];
  state.financialWorkspace.liabilities=[{
    id:"loan",name:"Car loan",balanceCents:80000,minimumPaymentCents:10000,dueDate:"2027-01-15"
  }];
  state.protectionPlans=[{
    id:"emergency-plan",name:"Emergency reserve",targetCents:90000,
    reserveAccountId:"reserve",monthlyEssentialCents:30000,active:true
  }];
  state.financialWorkspace.settings.emergencyMonths=3;

  const result=buildFinancialIntelligence(state,{
    asOf:"2026-12-20",month:"2026-12",forecastMonths:2
  });

  assert.equal(result.snapshot.monthly.income,100000);
  assert.equal(result.snapshot.monthly.expense,60000);
  assert.equal(result.liquidity.everydayCashCents,55000);
  assert.equal(result.liquidity.reserveBalanceCents,20000);
  assert.equal(result.liquidity.creditDebtCents,15000);
  assert.equal(result.liquidity.recordedLiabilityCents,80000);
  assert.equal(result.liquidity.totalDebtCents,95000);
  assert.equal(result.liquidity.assetValueCents,500000);
  assert.equal(result.liquidity.netWorthCents,480000);
  assert.ok(result.forecast.scheduledEvents.some(event=>event.source==="liability-minimum-payment"));
  assert.equal(result.liquidity.totalLiquidCents,75000);
  assert.equal(result.budgets[0].spentCents,45000);
  assert.equal(result.budgets[0].remainingCents,-15000);
  assert.equal(result.protectionPlans[0].coverageMonths,20000/30000);
  assert.equal(result.projectionRisk.reserveCoverageMonths,20000/30000);
  assert.equal(result.protectionPlans[0].recommendedTargetCents,90000);
  assert.equal(result.protectionPlans[0].recommendedGapCents,70000);
  assert.ok(result.alerts.some(alert=>alert.code==="budget-overrun"));
  assert.ok(result.alerts.some(alert=>alert.code==="reserve-below-target"));
  assert.equal(result.forecast.projection.length,2);
});

test("financial intelligence ignores pending movements when reporting current confirmed liquidity", () => {
  const state=createEmptyState();
  state.transactions=[{
    id:"pending-rent",type:"expense",status:"pending",amountCents:80000,
    date:"2026-12-25",accountId:"cash"
  }];
  const result=buildFinancialIntelligence(state,{
    asOf:"2026-12-20",month:"2026-12",forecastMonths:1
  });
  assert.equal(result.snapshot.totalBalanceCents,0);
  assert.equal(result.forecast.carryForward.expenseCents,80000);
  assert.equal(result.forecast.projection[0].projectedBalanceCents,-80000);
});

test("debt portfolio combines active loans and card balances using the canonical credit ledger", () => {
  const state=createEmptyState();
  const creditAccount={
    id:"card-account",name:"Credit card",type:"credit",
    openingBalanceCents:0,currency:"BRL",archivedAt:null
  };
  state.accounts.push(creditAccount);
  state.creditCards=[{
    id:"card-1",name:"Everyday card",accountId:"card-account",
    revolvingMonthlyPercent:3,minimumPaymentCents:5000,active:true
  }];
  state.transactions=[{
    id:"card-purchase",type:"expense",status:"confirmed",amountCents:20000,
    date:"2026-12-10",accountId:"card-account",cardId:"card-1"
  }];
  state.financialWorkspace.liabilities=[
    {id:"loan",name:"Personal loan",balanceCents:50000,annualInterestPercent:24,minimumPaymentCents:7000,status:"active"},
    {id:"paid-loan",name:"Paid loan",balanceCents:100000,annualInterestPercent:0,minimumPaymentCents:0,status:"paid"}
  ];
  const result=buildFinancialIntelligence(state,{asOf:"2026-12-20",month:"2026-12",forecastMonths:2});
  const card=result.debtPortfolio.find(debt=>debt.source==="credit-card");
  const loan=result.debtPortfolio.find(debt=>debt.id==="loan");
  assert.equal(card.balanceCents,20000);
  assert.equal(card.annualInterestPercent,36);
  assert.equal(card.minimumPaymentCents,5000);
  assert.equal(loan.balanceCents,50000);
  assert.equal(result.debtPortfolio.length,2);
  assert.equal(result.liquidity.totalDebtCents,70000);
  assert.equal(result.liquidity.recordedLiabilityCents,50000);
});


test("reserve coverage stays undefined until essential monthly costs are explicitly declared", () => {
  const state=createEmptyState();
  state.accounts.push({
    id:"reserve",name:"Emergency reserve",type:"reserve",
    openingBalanceCents:100000,currency:"BRL",archivedAt:null
  });
  state.transactions=[{
    id:"general-spending",type:"expense",status:"confirmed",amountCents:50000,
    date:"2026-12-10",accountId:"cash"
  }];
  const result=buildFinancialIntelligence(state,{
    asOf:"2026-12-20",month:"2026-12",forecastMonths:1
  });
  assert.equal(result.projectionRisk.reserveCoverageMonths,null);
  assert.equal(result.alerts.some(alert=>alert.code==="reserve-below-target"),false);
});


test("financial intelligence warns when linked modules no longer point to valid ledger records", () => {
  const state=createEmptyState();
  state.transactions=[{
    id:"orphan-expense",type:"expense",status:"confirmed",amountCents:12000,
    date:"2026-12-10",accountId:"deleted-account",sourceId:"deleted-income-source"
  }];
  const result=buildFinancialIntelligence(state,{
    asOf:"2026-12-20",month:"2026-12",forecastMonths:1
  });
  assert.equal(result.integrity.errorCount,1);
  assert.equal(result.integrity.warningCount,1);
  assert.ok(result.alerts.some(alert=>alert.code==="financial-data-integrity"));
});


test("budget envelopes and vault reserve plans feed the same ledger-derived intelligence", () => {
  const state=createEmptyState();
  state.accounts.push({
    id:"reserve",name:"Emergency reserve",type:"reserve",
    openingBalanceCents:60000,currency:"BRL",archivedAt:null
  });
  state.transactions=[{
    id:"groceries",type:"expense",status:"confirmed",amountCents:25000,
    date:"2026-12-10",accountId:"cash",categoryId:"food"
  }];
  state.financialWorkspace.categories=[{id:"food",name:"Groceries"}];
  state.financialWorkspace.envelopes=[{
    id:"food-envelope",name:"Groceries",category:"food",month:"2026-12",
    allocatedCents:20000,spentCents:99999,priority:"essential"
  }];
  state.financialWorkspace.reservePlans=[{
    id:"emergency-target",name:"Emergency reserve",targetCents:120000,
    monthsCoverage:3,active:true
  }];
  const result=buildFinancialIntelligence(state,{
    asOf:"2026-12-20",month:"2026-12",forecastMonths:1
  });
  assert.equal(result.envelopes[0].spentCents,25000);
  assert.equal(result.envelopes[0].remainingCents,-5000);
  assert.equal(result.envelopes[0].status,"over");
  assert.equal(result.reservePlanning.targetCents,120000);
  assert.equal(result.reservePlanning.availableCents,60000);
  assert.equal(result.reservePlanning.gapCents,60000);
  assert.equal(result.reservePlanning.coverageMonths,1.5);
  assert.equal(result.projectionRisk.reserveCoverageMonths,1.5);
  assert.ok(result.alerts.some(alert=>alert.code==="budget-overrun"));
  assert.ok(result.alerts.some(alert=>alert.code==="reserve-below-target"));
});
