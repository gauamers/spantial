import test from "node:test";
import assert from "node:assert/strict";
import {
  exampleForField,
  WRITING_ARM_TIMEOUT_MS,
  WRITING_IDLE_TIMEOUT_MS
} from "../src/app/forms/field-examples.js";

test("examples are chosen from the meaning of each field", () => {
  assert.equal(exampleForField("Account name", { type: "text" }), "e.g. Everyday chequing account");
  assert.equal(exampleForField("Description", { type: "text" }), "e.g. Set this amount aside for next month's bills.");
  assert.equal(exampleForField("Company", { type: "text" }), "e.g. North Shore Market");
  assert.equal(exampleForField("Role", { type: "text" }), "e.g. Retail sales associate");
  assert.equal(exampleForField("Plan or profile", { type: "text", name: "name" }), "e.g. Monthly essentials plan");
  assert.equal(exampleForField("Limit name", { type: "text", name: "limitName" }), "e.g. Coffee and takeout cap");
});

test("examples respect native input types and Canadian conventions", () => {
  assert.equal(exampleForField("Contact", { type: "email" }), "e.g. alex.morgan@example.ca");
  assert.equal(exampleForField("Phone", { type: "tel" }), "e.g. (416) 555-0134");
  assert.equal(exampleForField("Website", { type: "url" }), "e.g. https://example.ca");
  assert.equal(exampleForField("Search", { type: "search" }), "Search...");
});

test("numeric examples reflect the field meaning", () => {
  assert.equal(exampleForField("Interest rate", { type: "number" }), "e.g. 5");
  assert.equal(exampleForField("Quantity", { type: "number" }), "e.g. 2");
  assert.equal(exampleForField("Year", { type: "number" }), "e.g. 2026");
  assert.equal(exampleForField("Amount", { type: "number" }), "e.g. 150.00");
});

test("field identifiers help choose an example when labels are vague", () => {
  assert.equal(exampleForField("Amount used", { type: "number", name: "currentCents" }), "e.g. 150.00");
  assert.equal(exampleForField("Custom field", { type: "text", name: "observations" }), "e.g. Set this amount aside for next month's bills.");
});

test("unknown fields receive a concrete, neutral example rather than an instruction", () => {
  assert.equal(exampleForField("Custom field", { type: "text" }), "e.g. A short note about this entry");
});

test("writing guard timing has an explicit, bounded contract", () => {
  assert.equal(WRITING_ARM_TIMEOUT_MS, 3000);
  assert.equal(WRITING_IDLE_TIMEOUT_MS, 20000);
  assert.ok(WRITING_ARM_TIMEOUT_MS < WRITING_IDLE_TIMEOUT_MS);
});
