import test from "node:test";
import assert from "node:assert/strict";
import {
  blankState, parseMoney, money, accountBalances, totalBalance,
  monthActivity, forecastRows, addDays, shiftDate, categorySpend
} from "../src/moneta/core.js";
import { MODULES, GROUPS } from "../src/moneta/catalog.js";

test("MONETA exposes twenty-four distinct work areas", () => {
  assert.equal(MODULES.length, 24);
  assert.equal(new Set(MODULES.map(item => item.id)).size, 24);
  assert.equal(GROUPS.reduce((sum, group) => sum + group.modules.length, 0), 24);
});

test("Brazilian currency input is stored as integer cents", () => {
  assert.equal(parseMoney("1.234,56"), 123456);
  assert.equal(parseMoney("12,50"), 1250);
  assert.equal(parseMoney("0,01"), 1);
  assert.equal(parseMoney("1,234.56", "USD"), 123456);
  assert.equal(parseMoney("1,234.56", "CAD"), 123456);
  assert.equal(money(123456), "R$ 1.234,56");
});

test("tracked balance only includes opening balances and confirmed records", () => {
  const state = blankState();
  state.accounts.push({ id: "cash", name: "Cash", openingBalance: 10000 });
  state.incomeItems.push({ id: "i1", accountId: "cash", amount: 2500, date: "2026-12-20" });
  state.expenses.push({ id: "e1", accountId: "cash", amount: 1200, date: "2026-12-21" });
  assert.equal(totalBalance(state), 11300);
  assert.equal(accountBalances(state)[0].balance, 11300);
});

test("forecast records do not alter the confirmed tracked balance", () => {
  const state = blankState();
  state.accounts.push({ id: "cash", name: "Cash", openingBalance: 5000 });
  state.incomeSources.push({
    id: "salary", name: "Monthly income", amount: 200000,
    frequency: "monthly", nextDate: addDays(new Date().toISOString().slice(0,10), 5)
  });
  state.paymentPlans.push({
    id: "laptop", name: "Laptop", installmentAmount: 30000,
    installments: 10, paidInstallments: 2, frequency: "monthly",
    startDate: addDays(new Date().toISOString().slice(0,10), 8)
  });
  const before = totalBalance(state);
  const forecast = forecastRows(state, 90);
  assert.ok(forecast.some(item => item.source === "Income source"));
  assert.ok(forecast.some(item => item.source === "Payment plan"));
  assert.equal(totalBalance(state), before);
});

test("scheduled visits are not double counted alongside client recurrence estimates", () => {
  const state = blankState();
  const date = addDays(new Date().toISOString().slice(0,10), 4);
  state.clients.push({ id: "c1", name: "Client", defaultAmount: 5000, frequency: "weekly", nextDate: date });
  state.clientVisits.push({ id: "v1", clientId: "c1", clientName: "Client", amount: 6500, date, status: "scheduled" });
  const due = forecastRows(state, 10).filter(item => item.date === date);
  assert.equal(due.length, 1);
  assert.equal(due[0].amount, 6500);
  assert.equal(due[0].source, "Scheduled service");
});

test("monthly activity includes dated confirmed income and expenses only", () => {
  const state = blankState();
  const month = new Date().toISOString().slice(0,7);
  state.incomeItems.push({ amount: 9000, date: month + "-05" });
  state.expenses.push({ amount: 3000, date: month + "-06" });
  state.incomeSources.push({ amount: 80000, nextDate: month + "-10" });
  assert.deepEqual(monthActivity(state, month), { income: 9000, expenses: 3000, net: 6000 });
  const today = new Date().toISOString().slice(0,10);
  state.expenses.push({ amount: 500, category: "food", date: addDays(today,-6) });
  state.expenses.push({ amount: 900, category: "food", date: addDays(today,-8) });
  assert.equal(categorySpend(state,"food","weekly"),500);
});

test("date helpers advance recurring commitments", () => {
  assert.equal(addDays("2026-12-26", 7), "2027-01-02");
  assert.equal(shiftDate("2026-01-15", "yearly"), "2027-01-15");
  assert.equal(shiftDate("2026-01-31", "monthly", 1), "2026-02-28");
  assert.equal(shiftDate("2026-01-31", "monthly", 2), "2026-03-31");
  assert.equal(shiftDate("2024-02-29", "yearly", 1), "2025-02-28");
  const planState = blankState();
  planState.paymentPlans.push({ id:"p1", name:"Monthly plan", startDate:"2027-01-31", nextDate:"2027-02-28", installmentAmount:1000, installments:3, paidInstallments:1, frequency:"monthly" });
  const planDates = forecastRows(planState,100).filter(item=>item.source==="Payment plan").map(item=>item.date);
  assert.deepEqual(planDates,["2027-02-28","2027-03-31"]);
});
