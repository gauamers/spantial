import test from "node:test";
import assert from "node:assert/strict";
import { blankState, parseMoney, money } from "../src/moneta/core.js";
import {
  loadProfileIndex, getActiveProfile, loadProfileState, saveProfileState,
  createFinancialProfile, switchActiveProfile, addHouseholdMember,
  archiveHouseholdMember, activeMembers, validateProfileIndex
} from "../src/moneta/profiles.js";
import {
  calculateUnitPrice, buildEssentialBasket, compareProductStores,
  shoppingListTotals, householdExpenseSummary
} from "../src/moneta/groceries.js";
import { summariseQuotes } from "../src/moneta/exchange.js";
import { MODULES, GROUPS } from "../src/moneta/catalog.js";

class MemoryStorage {
  constructor(){ this.values=new Map(); }
  getItem(key){ return this.values.has(key)?this.values.get(key):null; }
  setItem(key,value){ this.values.set(key,String(value)); }
  removeItem(key){ this.values.delete(key); }
}

test("the expanded catalogue has twenty-four distinct work areas",()=>{
  assert.equal(MODULES.length,24);
  assert.equal(new Set(MODULES.map(module=>module.id)).size,24);
  assert.equal(GROUPS.reduce((sum,group)=>sum+group.modules.length,0),24);
  for(const id of ["transfers","household","groceries","currency-intelligence"])assert.ok(MODULES.some(module=>module.id===id));
});

test("Brazilian, American and Canadian monetary input formats are parsed consistently",()=>{
  assert.equal(parseMoney("1.234,56","BRL"),123456);
  assert.equal(parseMoney("1,234.56","USD"),123456);
  assert.equal(parseMoney("1,234.56","CAD"),123456);
  assert.equal(parseMoney("1234,56","CAD"),123456);
  assert.equal(parseMoney("0,01","BRL"),1);
  assert.match(money(123456,"BRL"),/1\.234,56/);
  assert.match(money(123456,"USD"),/1,234\.56/);
});

test("profiles preserve existing BRL data and create a separate CAD ledger",()=>{
  const storage=new MemoryStorage();
  const index=loadProfileIndex(storage);
  const brl=getActiveProfile(index);
  const brlState=loadProfileState(brl,storage);
  brlState.accounts[0].openingBalance=250000;
  saveProfileState(brl,brlState,storage);

  const withCad=createFinancialProfile(index,"CAD","Canada household",storage);
  const cad=getActiveProfile(withCad);
  const cadState=loadProfileState(cad,storage);
  cadState.accounts[0].openingBalance=10000;
  saveProfileState(cad,cadState,storage);

  const switched=switchActiveProfile(withCad,brl.id,storage);
  assert.equal(getActiveProfile(switched).currency,"BRL");
  assert.equal(loadProfileState(brl,storage).accounts[0].openingBalance,250000);
  assert.equal(loadProfileState(cad,storage).accounts[0].openingBalance,10000);
  assert.throws(()=>createFinancialProfile(withCad,"USD","Third profile",storage),/two|either|second/i);
  assert.equal(validateProfileIndex(withCad),true);
});

test("a profile permits seven active household members including the owner, never eight",()=>{
  const storage=new MemoryStorage();
  let index=loadProfileIndex(storage);
  const profile=getActiveProfile(index);
  for(let i=1;i<=6;i++)index=addHouseholdMember(index,profile.id,"Member "+i,storage).index;
  assert.equal(activeMembers(index.profiles[0]).length,7);
  assert.throws(()=>addHouseholdMember(index,profile.id,"Member 8",storage),/seven/i);
  const member=index.profiles[0].members.find(item=>item.name==="Member 1");
  index=archiveHouseholdMember(index,profile.id,member.id,storage);
  assert.equal(activeMembers(index.profiles[0]).length,6);
  assert.throws(()=>archiveHouseholdMember(index,profile.id,"profile-owner",storage),/owner/i);
});

test("profiles reject currency collisions and mismatched profile data",()=>{
  const storage=new MemoryStorage();
  const index=loadProfileIndex(storage);
  const cad=createFinancialProfile(index,"CAD","Canada",storage);
  assert.throws(()=>createFinancialProfile(cad,"CAD","Second CAD",storage),/already exists/i);
  const profile=getActiveProfile(cad);
  const state=loadProfileState(profile,storage);
  state.currency="USD";
  assert.throws(()=>saveProfileState(profile,state,storage),/currency mismatch/i);
});

test("unit prices compare different package sizes using common base units",()=>{
  const perKg=calculateUnitPrice(2500,500,"g");
  const twoKg=calculateUnitPrice(8000,2,"kg");
  assert.equal(perKg.baseUnit,"kg");
  assert.equal(perKg.pricePerBaseUnitCents,5000);
  assert.equal(twoKg.pricePerBaseUnitCents,4000);
  assert.equal(calculateUnitPrice(3000,1,"l").baseUnit,"l");
  assert.equal(calculateUnitPrice(3000,1000,"ml").pricePerBaseUnitCents,3000);
});

test("essential grocery basket only estimates products with an observed price",()=>{
  const state=blankState("BRL");
  state.products.push(
    {id:"rice",name:"Rice",essential:true,expectedMonthlyPacks:2},
    {id:"beans",name:"Beans",essential:true,expectedMonthlyPacks:3},
    {id:"chocolate",name:"Chocolate",essential:false,expectedMonthlyPacks:1}
  );
  state.priceObservations.push({id:"p1",productId:"rice",priceCents:2500,date:"2026-12-20",packageQuantity:5,packageUnit:"kg"});
  const basket=buildEssentialBasket(state);
  assert.equal(basket.totalCents,5000);
  assert.equal(basket.completeCount,1);
  assert.equal(basket.missingCount,1);
  assert.equal(basket.essentialCount,2);
});

test("store comparisons use the newest comparable unit price for each store",()=>{
  const state=blankState();
  state.priceObservations.push(
    {id:"a1",productId:"rice",store:"Market A",date:"2026-12-10",priceCents:3000,packageQuantity:1,packageUnit:"kg"},
    {id:"a2",productId:"rice",store:"Market A",date:"2026-12-20",priceCents:2800,packageQuantity:1,packageUnit:"kg"},
    {id:"b1",productId:"rice",store:"Market B",date:"2026-12-18",priceCents:2500,packageQuantity:1,packageUnit:"kg"}
  );
  const result=compareProductStores(state,"rice");
  assert.deepEqual(result.map(item=>item.store),["Market B","Market A"]);
  assert.equal(result[1].priceCents,2800);
});

test("shopping lists separate planned value from confirmed purchases",()=>{
  const totals=shoppingListTotals({items:[
    {quantity:2,unitPriceCents:2500,actualUnitPriceCents:2400,purchased:true},
    {quantity:1,unitPriceCents:1200,purchased:false}
  ]});
  assert.equal(totals.plannedCents,6200);
  assert.equal(totals.purchasedCents,4800);
  assert.equal(totals.itemCount,2);
  assert.equal(totals.purchasedCount,1);
});

test("shared household spending is allocated without duplicating paid expenses",()=>{
  const state=blankState();
  state.expenses.push(
    {id:"e1",date:"2026-12-05",amount:10000,memberId:"owner",allocation:"shared"},
    {id:"e2",date:"2026-12-06",amount:3000,memberId:"member-2",allocation:"individual"}
  );
  state.bills.push({id:"b1",name:"Electricity",amount:5000,memberId:"owner",paid:false});
  const profile={members:[
    {id:"owner",name:"Owner",active:true},
    {id:"member-2",name:"Member 2",active:true}
  ]};
  const report=householdExpenseSummary(state,profile,"2026-12");
  assert.equal(report[0].paidCents,10000);
  assert.equal(report[0].allocatedCents,5000);
  assert.equal(report[1].paidCents,3000);
  assert.equal(report[1].allocatedCents,8000);
  assert.equal(report[0].responsibleBillsCents,5000);
});

test("FX consensus averages fresh independent quotes and flags a divergent outlier",()=>{
  const now=Date.now(),observedAt=new Date(now-60_000).toISOString();
  const result=summariseQuotes([
    {provider:"awesome",currency:"USD",rate:5.20,observedAt,fetchedAt:now},
    {provider:"bcb",currency:"USD",rate:5.24,observedAt,fetchedAt:now},
    {provider:"frankfurter",currency:"USD",rate:5.22,observedAt,fetchedAt:now},
    {provider:"exchangerate",currency:"USD",rate:8.50,observedAt,fetchedAt:now}
  ],now);
  assert.ok(result.rate>5.20&&result.rate<5.24);
  assert.equal(result.used.length,3);
  assert.equal(result.confidence,"Strong");
  assert.equal(result.quotes.find(item=>item.provider==="exchangerate").outlier,true);
});

test("stale FX observations are not included as fresh consensus data",()=>{
  const now=Date.now();
  const result=summariseQuotes([
    {provider:"awesome",currency:"CAD",rate:3.9,observedAt:new Date(now-3*60*60*1000).toISOString(),fetchedAt:now}
  ],now);
  assert.equal(result.rate,null);
  assert.equal(result.quotes[0].stale,true);
});
