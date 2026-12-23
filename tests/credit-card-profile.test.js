import test from "node:test";
import assert from "node:assert/strict";
import { createCreditCard, cardAvailableLimit, cardStatement } from "../src/domain/advanced-finance.js";

test("credit card profile preserves issuer, purpose and primary-card metadata", () => {
  const card = createCreditCard({
    id: "card-1", name: "Principal", issuer: "Banco Exemplo", purpose: "online",
    isPrimary: true, accountId: "account-1", limitCents: 150000,
    closingDay: 10, dueDay: 20
  });
  assert.equal(card.issuer, "Banco Exemplo");
  assert.equal(card.purpose, "online");
  assert.equal(card.isPrimary, true);
  assert.equal(card.active, true);
});

test("legacy card profiles receive safe metadata defaults", () => {
  const card = createCreditCard({
    id: "legacy-card", name: "Cartão antigo", accountId: "account-1",
    limitCents: 50000, closingDay: 5, dueDay: 15
  });
  assert.equal(card.issuer, "");
  assert.equal(card.purpose, "general");
  assert.equal(card.isPrimary, false);
});

test("card profile rejects unsupported purposes", () => {
  assert.throws(() => createCreditCard({
    name: "Cartão", accountId: "account-1", limitCents: 50000,
    closingDay: 5, dueDay: 15, purpose: "cash"
  }), /Finalidade do cartão inválida/);
});

test("monthly card statement separates purchases and payments without changing available credit rules", () => {
  const card = { id: "card-1", limitCents: 100000, closingDay: 10, dueDay: 20 };
  const transactions = [
    { id: "buy-1", cardId: "card-1", type: "expense", status: "confirmed", amountCents: 25000, date: "2026-12-02" },
    { id: "pay-1", cardId: "card-1", type: "transfer", cardPayment: true, status: "confirmed", amountCents: 10000, date: "2026-12-05" }
  ];
  const statement = cardStatement(card, transactions, "2026-12");
  assert.equal(statement.purchasesCents, 25000);
  assert.equal(statement.paymentsCents, 10000);
  assert.equal(statement.outstandingCents, 15000);
  assert.equal(cardAvailableLimit(card, transactions), 85000);
});

test("card available limit rejects unsafe aggregate totals rather than rounding silently",()=>{
  const card={id:"large",limitCents:Number.MAX_SAFE_INTEGER};
  const transactions=[
    {cardId:"large",type:"expense",status:"confirmed",amountCents:Number.MAX_SAFE_INTEGER},
    {cardId:"large",type:"expense",status:"confirmed",amountCents:1}
  ];
  assert.throws(()=>cardAvailableLimit(card,transactions),/inteiro seguro/i);
});
test("card statement requires a real calendar month",()=>{
  const card={id:"card-1",limitCents:100000};
  assert.throws(()=>cardStatement(card,[],"2026-13"),/Mês da factura inválido/);
});
test("card statement protects accumulated purchases against cent overflow",()=>{
  const card={id:"card-1",limitCents:Number.MAX_SAFE_INTEGER};
  const transactions=[
    {cardId:"card-1",type:"expense",status:"confirmed",amountCents:Number.MAX_SAFE_INTEGER,date:"2026-12-01"},
    {cardId:"card-1",type:"expense",status:"confirmed",amountCents:1,date:"2026-12-02"}
  ];
  assert.throws(()=>cardStatement(card,transactions,"2026-12"),/inteiro seguro/i);
});

test("credit card profile stores an optional minimum payment", () => {
  const configured=createCreditCard({
    id:"card-minimum",name:"Card",accountId:"account-1",limitCents:150000,
    closingDay:10,dueDay:20,minimumPaymentCents:12500
  });
  assert.equal(configured.minimumPaymentCents,12500);
  const legacy=createCreditCard({
    id:"card-legacy-minimum",name:"Legacy card",accountId:"account-2",
    limitCents:100000,closingDay:10,dueDay:20
  });
  assert.equal(legacy.minimumPaymentCents,0);
  assert.throws(()=>createCreditCard({
    name:"Invalid card",accountId:"account-3",limitCents:100000,
    closingDay:10,dueDay:20,minimumPaymentCents:1.5
  }),/pagamento mínimo/i);
});
