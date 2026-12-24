import test from "node:test";
import assert from "node:assert/strict";
import { buildFinancialSnapshot } from "../src/domain/financial-snapshot.js";

const state = {
  accounts: [{ id: "bank", openingBalanceCents: 100000 }, { id: "reserve", openingBalanceCents: 0 }],
  transactions: [
    { id: "salary", type: "income", status: "confirmed", amountCents: 80000, date: "2026-12-02", accountId: "bank", description: "Salário" },
    { id: "food", type: "expense", status: "confirmed", amountCents: 12000, date: "2026-12-03", accountId: "bank", categoryId: "food", description: "Mercado" },
    { id: "move", type: "transfer", status: "confirmed", amountCents: 20000, date: "2026-12-04", accountId: "bank", destinationAccountId: "reserve", description: "Reserva" },
    { id: "future", type: "income", status: "confirmed", amountCents: 50000, date: "2027-01-02", accountId: "bank", description: "Receita futura" }
  ],
  pendingIncome: [{ id: "pending", status: "pending", amountCents: 30000, date: "2026-12-10" }],
  plannedPayments: [{ id: "bill", active: true, status: "pending", amountCents: 9000, dueDate: "2026-12-20" }]
};

test("one shared snapshot excludes pending income and future receipts from confirmed liquidity", () => {
  const result = buildFinancialSnapshot(state, { asOf: "2026-12-16", month: "2026-12" });
  assert.equal(result.totalBalanceCents, 168000);
  assert.equal(result.pendingIncomeCents, 30000);
  assert.equal(result.monthly.income, 80000);
  assert.equal(result.monthly.expense, 12000);
  assert.equal(result.monthly.net, 68000);
  assert.equal(result.transfersCents, 20000);
});
test("snapshot reports open commitments without turning them into paid expenses", () => {
  const result = buildFinancialSnapshot(state, { asOf: "2026-12-16", month: "2026-12" });
  assert.equal(result.openCommitmentCount, 1);
  assert.equal(result.openCommitmentCents, 9000);
  assert.equal(result.monthly.expense, 12000);
});
test("snapshot groups actual expenses by category", () => {
  const result = buildFinancialSnapshot(state, { asOf: "2026-12-16", month: "2026-12" });
  assert.deepEqual(result.expensesByCategory, [{ categoryId: "food", amountCents: 12000 }]);
});
test("snapshot is read-only and does not mutate canonical state", () => {
  const before = JSON.stringify(state);
  buildFinancialSnapshot(state, { asOf: "2026-12-16", month: "2026-12" });
  assert.equal(JSON.stringify(state), before);
});
test("snapshot flags duplicate candidates without deleting either transaction", () => {
  const duplicateState = structuredClone(state);
  duplicateState.transactions.push({ ...duplicateState.transactions[1], id: "food-copy" });
  const result = buildFinancialSnapshot(duplicateState, { asOf: "2026-12-16", month: "2026-12" });
  assert.ok(result.qualityIssues.some(issue => issue.code === "possible_duplicate"));
  assert.equal(duplicateState.transactions.length, 5);
});

test("snapshot rejects impossible reference months",()=>{
  assert.throws(()=>buildFinancialSnapshot(state,{asOf:"2026-12-16",month:"2026-13"}),/mês/i);
});
test("snapshot refuses totals that exceed safe integer precision",()=>{
  const huge={accounts:[{id:"bank",openingBalanceCents:Number.MAX_SAFE_INTEGER},{id:"reserve",openingBalanceCents:1}],transactions:[]};
  assert.throws(()=>buildFinancialSnapshot(huge,{asOf:"2026-12-16",month:"2026-12"}),/inteiro seguro/i);
});


test("snapshot identifies broken links between ledger entries and their source records", () => {
  const linkedState = structuredClone(state);
  linkedState.settings = { currency:"BRL" };
  linkedState.accounts[0].currency = "CAD";
  linkedState.transactions[0].sourceId = "missing-source";
  linkedState.transactions[1].accountId = "missing-account";
  linkedState.transactions[2].destinationAccountId = "missing-destination";
  linkedState.incomeSources = [{id:"source-without-account",accountId:"missing-source-account"}];
  linkedState.commitments = [{
    id:"commitment-without-account",accountId:"missing-commitment-account",transactionId:"missing-commitment-transaction"
  }];
  linkedState.incomeOccurrences = [{
    id:"orphan-occurrence",sourceId:"missing-source",transactionId:"missing-transaction"
  }];
  const result = buildFinancialSnapshot(linkedState,{asOf:"2026-12-16",month:"2026-12"});
  const codes = result.qualityIssues.map(issue=>issue.code);
  assert.ok(codes.includes("account-currency-mismatch"));
  assert.ok(codes.includes("missing-income-source"));
  assert.ok(codes.includes("missing-transaction-account"));
  assert.ok(codes.includes("missing-transfer-destination"));
  assert.ok(codes.includes("orphan-income-occurrence-source"));
  assert.ok(codes.includes("missing-income-occurrence-transaction"));
  assert.ok(codes.includes("missing-income-source-account"));
  assert.ok(codes.includes("missing-commitment-account"));
  assert.ok(codes.includes("missing-commitment-transaction"));
});


test("snapshot excludes accounts and movements denominated in another financial profile", () => {
  const mixed = structuredClone(state);
  mixed.settings = { currency:"BRL" };
  mixed.accounts[0].currency = "BRL";
  mixed.accounts[1].currency = "CAD";
  mixed.transactions.push({
    id:"cad-income",type:"income",status:"confirmed",amountCents:900000,
    date:"2026-12-05",accountId:"reserve"
  });
  const result = buildFinancialSnapshot(mixed,{asOf:"2026-12-16",month:"2026-12"});
  assert.equal(result.balances.bank,168000);
  assert.equal(result.balances.reserve,undefined);
  assert.equal(result.monthly.income,80000);
  assert.equal(result.totalBalanceCents,168000);
  assert.ok(result.qualityIssues.some(issue=>issue.code==="account-currency-mismatch"));
});


test("future-dated confirmed entries are not reported as current-month actuals", () => {
  const future = structuredClone(state);
  future.transactions.push({
    id:"future-this-month",type:"expense",status:"confirmed",amountCents:45000,
    date:"2026-12-29",accountId:"bank",categoryId:"food"
  });
  const result = buildFinancialSnapshot(future,{asOf:"2026-12-16",month:"2026-12"});
  assert.equal(result.monthly.expense,12000);
  assert.equal(result.expensesByCategory.find(item=>item.categoryId==="food").amountCents,12000);
  assert.equal(result.totalBalanceCents,168000);
});
