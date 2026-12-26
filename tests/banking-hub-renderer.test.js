import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyState } from "../src/domain/core/financial-state.js";
import { renderBankingHub } from "../src/app/banking-hub-renderer.js";

function makeContext() {
  const state = createEmptyState();
  const profileLedger = { accounts: state.accounts, transactions: state.transactions };
  return {
    state,
    profileLedger,
    balances: {},
    money: cents => "R$ " + ((Number(cents ?? 0) / 100).toFixed(2)),
    esc: value => String(value ?? "").replace(/[&<>"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]),
    month: "2026-12",
    currentDate: "2026-12-26",
    getInterfaceLanguage: () => "en-CA",
    cardAvailableLimit: () => 0,
    cardStatement: () => ({ outstandingCents: 0, purchasesCents: 0, paymentsCents: 0 }),
    cardCycleForDate: () => ({ closingDate: "2026-12-28", dueDate: "2027-01-08" }),
    goalProgress: () => ({ ratio: 0.5, contributedCents: 5000 }),
    projectUsage: () => ({ spentCents: 1000, remainingCents: 9000 }),
    renderStatementPage: () => '<section data-statement-page>Statement</section>',
    diagnoseState: () => ({ healthy: true }),
    buildFinancialIntelligence: () => ({ protectionPlans: [] })
  };
}

test("the major destinations render their own cohesive banking hubs", () => {
  const context = makeContext();
  const cases = [
    ["vault", "hub-accounts"],
    ["credit-assets", "hub-cards"],
    ["cashflow", "hub-activity"],
    ["commitments", "hub-payments"],
    ["goals-projects", "hub-savings"],
    ["income-work", "hub-income"],
    ["intelligence", "hub-insights"],
    ["financial-protection", "hub-protection"],
    ["shopping", "hub-purchases"],
    ["administration", "hub-administration"]
  ];
  for (const [moduleId, className] of cases) {
    const html = renderBankingHub(moduleId, undefined, context);
    assert.ok(html.includes('class="moneta-financial-hub ' + className + '"'), moduleId);
    assert.ok(html.includes('class="moneta-hub-tabs"'), moduleId);
  }
});

test("the Cards centre separates statements, instalments, forecasts and activity", () => {
  const context = makeContext();
  const overview = renderBankingHub("credit-assets", "overview", context);
  assert.match(overview, /Statements/);
  assert.match(overview, /Instalments/);
  assert.match(overview, /Smart forecast/);
  const statementView = renderBankingHub("credit-assets", "statements", context);
  assert.match(statementView, /Statements and payment dates/);
  const instalmentView = renderBankingHub("credit-assets", "instalments", context);
  assert.match(instalmentView, /Remaining instalments/);
  const activityView = renderBankingHub("credit-assets", "activity", context);
  assert.match(activityView, /Recent card activity/);
});

test("the card forecast groups only recorded future instalments by month", () => {
  const context = makeContext();
  context.state.financialWorkspace ??= {};
  context.state.financialWorkspace.purchasePlans = [{
    id: "plan-1",
    description: "Laptop",
    cardId: "card-1",
    transactionIds: ["inst-1", "inst-2", "inst-3"]
  }];
  context.state.transactions = [
    { id: "inst-1", type: "expense", status: "pending", amountCents: 12000, date: "2026-12-30", installmentNumber: 2, installmentCount: 6 },
    { id: "inst-2", type: "expense", status: "pending", amountCents: 12000, date: "2027-01-30", installmentNumber: 3, installmentCount: 6 },
    { id: "inst-3", type: "expense", status: "pending", amountCents: 12000, date: "2026-12-01", installmentNumber: 1, installmentCount: 6 }
  ];
  context.profileLedger.transactions = context.state.transactions;
  const html = renderBankingHub("credit-assets", "forecast", context);
  assert.match(html, /Expected instalment schedule/);
  assert.equal((html.match(/class="hub-forecast-month"/g) || []).length, 2);
  assert.match(html, /Past due/);
  assert.match(html, /Upcoming/);
  assert.match(html, /R\$ 240\.00/);
  assert.match(html, /R\$ 120\.00/);
});

test("Assets and property live inside Accounts instead of a standalone tool page", () => {
  const context = makeContext();
  context.state.assets = [{ id: "asset-1", name: "Laptop", kind: "equipment", acquiredAt: "2026-10-10", currentValueCents: 250000 }];
  const html = renderBankingHub("vault", "assets", context);
  assert.match(html, /Assets &amp; property|Assets & property/);
  assert.match(html, /Laptop/);
  assert.match(html, /data-revalue-asset="asset-1"/);
  assert.match(html, /R\$ 2500\.00/);
});

test("Accounts All records is a real financial register, never the legacy tool catalogue", () => {
  const context = makeContext();
  context.state.accounts = [];
  context.profileLedger.accounts = [];
  const empty = renderBankingHub("vault", "records", context);
  assert.match(empty, /Your register is ready/);
  assert.doesNotMatch(empty, /Savings goals|Smart allocation|Withdrawal rules|No records in this tool yet/);

  context.state.accounts = [{ id: "bank-1", name: "Everyday account", type: "bank" }];
  context.profileLedger.accounts = context.state.accounts;
  context.balances["bank-1"] = 125000;
  context.state.assets = [{ id: "asset-1", name: "Laptop", kind: "Equipment", acquiredAt: "2026-10-10", currentValueCents: 250000 }];
  context.state.creditCards = [{ id: "card-1", name: "Everyday card", issuer: "MONETA", active: true, limitCents: 500000 }];
  context.state.transactions = [{ id: "tx-1", type: "expense", status: "confirmed", amountCents: 2500, date: "2026-12-12", description: "Groceries" }];
  context.profileLedger.transactions = context.state.transactions;

  const html = renderBankingHub("vault", "records", context);
  assert.match(html, /Your financial records/);
  assert.match(html, /Everyday account/);
  assert.match(html, /Laptop/);
  assert.match(html, /Everyday card/);
  assert.match(html, /Groceries/);
  assert.doesNotMatch(html, /Savings goals|Smart allocation|Withdrawal rules|No records in this tool yet/);
});

test("the Activity centre keeps transfers separate from income and expenses", () => {
  const context = makeContext();
  context.state.transactions = [
    { id: "income-1", type: "income", status: "confirmed", amountCents: 10000, date: "2026-12-10", description: "Pay" },
    { id: "expense-1", type: "expense", status: "confirmed", amountCents: 2500, date: "2026-12-12", description: "Groceries" },
    { id: "transfer-1", type: "transfer", status: "confirmed", amountCents: 4000, date: "2026-12-15", description: "Savings transfer" }
  ];
  context.profileLedger.transactions = context.state.transactions;
  const html = renderBankingHub("cashflow", "overview", context);
  assert.match(html, /MONEY IN/);
  assert.match(html, /MONEY OUT/);
  assert.match(html, /TRANSFERS/);
  assert.match(html, /All activity/);
  assert.match(html, /Transfers/);
});


test("specialist operations live inside their matching financial centres", () => {
  const context = makeContext();
  const cards = renderBankingHub("credit-assets", "tools", context);
  assert.match(cards, /data-simulate-debt/);
  assert.match(cards, /debt-extra-payment/);
  assert.match(cards, /debt-strategy/);

  const payments = renderBankingHub("commitments", "tools", context);
  assert.match(payments, /data-record-meter/);
  assert.match(payments, /data-rollover-bills/);
  assert.match(payments, /data-generate-due-recurrences/);

  const shopping = renderBankingHub("shopping", "tools", context);
  assert.match(shopping, /data-stock-purchase/);
  assert.match(shopping, /data-stock-consumption/);
  assert.match(shopping, /data-receive-batch/);
  assert.match(shopping, /data-consume-batch/);

  const forecast = renderBankingHub("intelligence", "forecast", context);
  assert.match(forecast, /data-calculate-forecast/);
  assert.match(forecast, /forecast-horizon/);
  assert.match(forecast, /forecast-scenario/);
});
