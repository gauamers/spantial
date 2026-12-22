import test from "node:test";
import assert from "node:assert/strict";
import { createTransaction, calculateBalances, summarize, isISODate, currentLocalISODate } from "../src/domain/ledger.js";
import { toCents, formatMoney } from "../src/domain/money.js";

const accounts = [{id:"a",openingBalanceCents:10000},{id:"b",openingBalanceCents:0}];

test("converts Brazilian currency input to integer cents",()=>assert.equal(toCents("1.234,56"),123456));
test("formats cents without floating point drift",()=>assert.equal(formatMoney(199), "R$ 1.99"));
test("pending income does not affect confirmed balance",()=>{
  const tx=createTransaction({id:"x",type:"income",status:"pending",amountCents:5000,date:"2026-01-02",accountId:"a"});
  assert.equal(calculateBalances(accounts,[tx]).a,10000);
});
test("internal transfer changes account distribution, not total wealth",()=>{
  const tx=createTransaction({id:"x",type:"transfer",amountCents:3000,date:"2026-01-02",accountId:"a",destinationAccountId:"b"});
  const result=calculateBalances(accounts,[tx]);
  assert.equal(result.a,7000); assert.equal(result.b,3000); assert.equal(result.a+result.b,10000);
});
test("monthly result is income minus expense and excludes transfers",()=>{
  const rows=[
    createTransaction({id:"i",type:"income",amountCents:10000,date:"2026-03-02",accountId:"a"}),
    createTransaction({id:"e",type:"expense",amountCents:2500,date:"2026-03-03",accountId:"a"}),
    createTransaction({id:"t",type:"transfer",amountCents:3000,date:"2026-03-04",accountId:"a",destinationAccountId:"b"})
  ];
  assert.deepEqual(summarize(rows,"2026-03"),{income:10000,expense:2500,net:7500});
});
test("monthly summary excludes pending and cancelled movements",()=>{
  const rows=[
    createTransaction({id:"p",type:"income",status:"pending",amountCents:9000,date:"2026-03-02",accountId:"a"}),
    createTransaction({id:"c",type:"expense",status:"cancelled",amountCents:3000,date:"2026-03-03",accountId:"a"})
  ];
  assert.deepEqual(summarize(rows,"2026-03"),{income:0,expense:0,net:0});
});
test("rejects transfer without a distinct destination",()=>assert.throws(()=>createTransaction({type:"transfer",amountCents:100,date:"2026-01-01",accountId:"a",destinationAccountId:"a"})));
test("rejects impossible calendar dates instead of normalising them",()=>{
  assert.equal(isISODate("2026-02-28"),true);
  assert.equal(isISODate("2026-02-29"),false);
  assert.throws(()=>createTransaction({type:"expense",amountCents:100,date:"2026-02-31",accountId:"a"}));
});

test("parses HTML decimal-point inputs and Brazilian grouped currency", () => {
  assert.equal(toCents("5.50"), 550);
  assert.equal(toCents("1234.56"), 123456);
  assert.equal(toCents("1.234,56"), 123456);
  assert.equal(toCents("R$ 1.234,56"), 123456);
});

test("rounds numeric decimal input without binary floating-point loss",()=>{
  assert.equal(toCents(1.005),101);
  assert.equal(toCents(2.675),268);
});
test("rejects ambiguous or malformed monetary strings instead of silently changing their meaning",()=>{
  assert.throws(()=>toCents("12,34,56"),/valor válido/i);
  assert.throws(()=>toCents("12.3456"),/duas casas/i);
  assert.throws(()=>toCents("R$"),/inválido/i);
});
test("accepts a negative opening balance while keeping transaction amounts positive",()=>{
  const result=calculateBalances([{id:"credit",openingBalanceCents:-12000}],[]);
  assert.equal(result.credit,-12000);
  assert.throws(()=>createTransaction({type:"expense",amountCents:-1,date:"2026-01-01",accountId:"a"}));
});
test("rejects invalid month keys and unsafe balance overflow",()=>{
  assert.throws(()=>summarize([],"2026-13"),/mês/i);
  assert.throws(()=>calculateBalances([{id:"a",openingBalanceCents:Number.MAX_SAFE_INTEGER}],[{
    id:"overflow",type:"income",status:"confirmed",amountCents:1,date:"2026-01-01",accountId:"a"
  }]),/inteiro seguro/i);
});

test("default balance reference uses the local calendar date and excludes future-dated confirmed movements",()=>{
  const now=new Date(2026,11,20,12,0,0);
  assert.equal(currentLocalISODate(now),"2026-12-20");
  const result=calculateBalances([{id:"cash",openingBalanceCents:10000}],[
    {id:"past",type:"income",status:"confirmed",amountCents:5000,date:"2026-12-19",accountId:"cash"},
    {id:"today",type:"expense",status:"confirmed",amountCents:1000,date:"2026-12-20",accountId:"cash"},
    {id:"future",type:"income",status:"confirmed",amountCents:90000,date:"2026-12-21",accountId:"cash"}
  ],"2026-12-20");
  assert.equal(result.cash,14000);
});
test("local date formatter follows the supplied Date object's calendar rather than UTC slicing",()=>{
  const localDate=new Date(2026,0,1,0,30,0);
  assert.equal(currentLocalISODate(localDate),"2026-01-01");
  assert.throws(()=>currentLocalISODate("2026-01-01"),/Data local/i);
});

test("currency display follows the selected interface locale", () => {
  assert.match(formatMoney(123456, "BRL", "en-CA"), /1,234\.56/);
  assert.match(formatMoney(123456, "BRL", "pt-BR"), /1\.234,56/);
  assert.match(formatMoney(123456, "CAD", "en-CA"), /1,234\.56/);
  assert.match(formatMoney(123456, "CAD", "pt-BR"), /1\.234,56/);
});
