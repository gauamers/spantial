import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspaceActionController } from "../src/app/workspace-action-controller.js";

test("overdue bill rollover commits returned state before save and render", () => {
  const handlers = {};
  const button = { addEventListener: (type, handler) => { handlers.rollover = handler; } };
  const view = {
    querySelectorAll: () => [],
    querySelector: selector => selector === "[data-rollover-bills]" ? button : null
  };
  const calls = [];
  const original = { financialWorkspace: { utilityBills: [] } };
  let currentState = original;
  const controller = createWorkspaceActionController({
    view,
    $: () => null,
    getState: () => currentState,
    setState: value => { currentState = value; calls.push(["setState", value]); },
    save: () => calls.push(["save"]),
    render: () => calls.push(["render"]),
    notify: message => calls.push(["notify", message]),
    rolloverOverdueUtilityBills: state => ({ ...state, rolledOver: true, result: { count: 2 } }),
    openWorkspaceForm() {},
    openWorkspaceDelete() {},
    openUtilityPaymentForm() {},
    openMeterReadingForm() {},
    openInventoryBatchForm() {},
    openInventoryConsumptionForm() {},
    openTransactionAuditForm() {},
    runForecast() {},
    openProjectExpenseForm() {},
    openAssetRevaluationForm() {},
    openStockMovementForm() {},
    openInstallmentPlanForm() {},
    applyCardFinanceCharges() { throw new Error("unused"); },
    generateAllDueRecurrences() { throw new Error("unused"); },
    simulateDebtAmortization() { throw new Error("unused"); },
    setCreditCardActive() { throw new Error("unused"); },
    toCents: value => Number(value) * 100,
    money: value => String(value),
    esc: value => String(value)
  });

  controller.wireWorkspaceActions();
  handlers.rollover();

  assert.equal(currentState.rolledOver, true);
  assert.equal(Object.hasOwn(currentState, "result"), false);
  assert.deepEqual(calls.map(call => call[0]), ["setState", "save", "render"]);
});
