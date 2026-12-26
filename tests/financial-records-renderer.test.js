import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyState } from "../src/domain/core/financial-state.js";
import { renderFinancialRecords } from "../src/app/financial-records-renderer.js";
import { MODULES } from "../src/app/module-registry.js";

const context = state => ({
  state,
  title: "Financial calendar",
  money: cents => "R$ " + (Number(cents || 0) / 100).toFixed(2),
  esc: value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;"),
  getInterfaceLanguage: () => "en-CA"
});

test("every banking module has a clean register destination without the legacy tool catalogue", () => {
  const state = createEmptyState();
  for (const module of MODULES.filter(item => item.id !== "overview")) {
    const html = renderFinancialRecords(module.id, context(state));
    assert.match(html, new RegExp('data-record-register="' + module.id + '"'));
    assert.match(html, /data-open-record-picker=/);
    assert.doesNotMatch(html, /workspace-card|workspace-group|No records in this tool yet/);
  }
});

test("the records register displays saved entries and contextual edit/delete actions", () => {
  const state = createEmptyState();
  state.financialWorkspace.schoolCalendarItems = [{
    id: "school-event-1",
    title: "Tuition payment",
    date: "2027-02-10",
    amountCents: 12500,
    status: "planned"
  }];
  const html = renderFinancialRecords("calendar", context(state));
  assert.match(html, /Tuition payment/);
  assert.match(html, /Feb/);
  assert.match(html, /2027/);
  assert.match(html, /R\$ 125\.00/);
  assert.match(html, /data-workspace-edit="workspace\.schoolCalendarItems"/);
  assert.match(html, /data-workspace-delete="workspace\.schoolCalendarItems"/);
  assert.doesNotMatch(html, /No records in this tool yet/);
});
