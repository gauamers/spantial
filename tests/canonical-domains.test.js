import test from "node:test";
import assert from "node:assert/strict";
import { createAccount } from "../src/domain/accounts.js";
import { createIncomeSource, createIncomeOccurrence, pendingIncomeTotal } from "../src/domain/income.js";
import { createCommitment, deferCommitment } from "../src/domain/commitments.js";
import { recordIncomeOccurrence, confirmIncomeOccurrence, recordCommitment, payCommitment } from "../src/application/commands/financial-commands.js";
import { createEmptyState } from "../src/domain/financial-state.js";
import { loadState, saveState, restoreBackup, readRecoveryBackup, diagnoseState, exportBackup, validateState, setActiveFinancialCurrency } from "../src/infrastructure/storage.js";

const memoryStorage = () => {
  const values = new Map();
  return { getItem: key => values.has(key) ? values.get(key) : null, setItem: (key,value) => values.set(key,String(value)), removeItem: key => values.delete(key) };
};

test("income forecasts remain separate from the universal confirmed ledger", () => {
  const state = createEmptyState();
  const source = createIncomeSource({ id:"job", name:"Trabalho", frequency:"monthly", expectedAmountCents:150000 });
  state.incomeSources.push(source);
  const withOccurrence = recordIncomeOccurrence(state, { id:"salary-dec", sourceId:"job", expectedDate:"2026-12-20", amountCents:150000 });
  assert.equal(withOccurrence.transactions.length, 0);
  assert.equal(pendingIncomeTotal(withOccurrence.incomeOccurrences), 150000);
  const received = confirmIncomeOccurrence(withOccurrence, "salary-dec", { accountId:"cash", date:"2026-12-20" });
  assert.equal(received.transactions.length, 1);
  assert.equal(received.incomeOccurrences[0].status, "received");
  assert.throws(() => confirmIncomeOccurrence(received, "salary-dec", { accountId:"cash", date:"2026-12-20" }), /já foi confirmada/);
});

test("commitment payment creates exactly one expense and marks the obligation paid", () => {
  const state = createEmptyState();
  const withCommitment = recordCommitment(state, { id:"rent", name:"Aluguel", amountCents:80000, dueDate:"2026-12-10" });
  const paid = payCommitment(withCommitment, "rent", { accountId:"cash", date:"2026-12-10" });
  assert.equal(paid.transactions.length, 1);
  assert.equal(paid.commitments[0].status, "paid");
  assert.equal(paid.transactions[0].type, "expense");
  assert.throws(() => payCommitment(paid, "rent", { accountId:"cash", date:"2026-12-10" }), /já foi pago/);
});

test("commitment deferral preserves the original obligation and links the deferred copy", () => {
  const original = createCommitment({ id:"water", name:"Água", amountCents:5000, dueDate:"2026-12-10" });
  const deferred = deferCommitment(original, "2027-01-10");
  assert.equal(original.dueDate, "2026-12-10");
  assert.equal(deferred.deferredFrom, "2026-12-10");
  assert.equal(deferred.parentId, "water");
});

test("storage distinguishes a genuinely new installation from corrupt data", () => {
  const storage = memoryStorage();
  assert.equal(loadState(storage).status, "new");
  storage.setItem("financial-power.profile.BRL.v1", "{broken");
  const result = loadState(storage);
  assert.equal(result.status, "recovery-required");
  assert.equal(result.state, null);
  assert.equal(storage.getItem("financial-power.profile.BRL.v1"), "{broken");
});

test("storage migrates schema v1 only after retaining a raw recovery copy", () => {
  const storage = memoryStorage();
  const old = { schemaVersion:1, accounts:[{id:"cash",name:"Carteira",type:"cash",openingBalanceCents:0}], transactions:[], settings:{discipline:"balanced"} };
  storage.setItem("financial-power.v1", JSON.stringify(old));
  const result = loadState(storage);
  assert.equal(result.status, "migrated");
  assert.equal(result.state.schemaVersion, 4);
  assert.equal(JSON.parse(readRecoveryBackup(storage)).schemaVersion, 1);
});

test("schema v2 migrates to v4 without losing canonical collections",()=>{
  const storage=memoryStorage();
  const old={schemaVersion:2,accounts:[{id:"cash",name:"Carteira",type:"cash",openingBalanceCents:0}],transactions:[],incomeSources:[],incomeOccurrences:[],commitments:[],recurrenceRules:[],creditCards:[],assets:[],budgets:[],shoppingLists:[],goals:[],projects:[],protectionPlans:[],auditLog:[],settings:{discipline:"balanced"}};
  storage.setItem("financial-power.v1",JSON.stringify(old));
  const result=loadState(storage);
  assert.equal(result.state.schemaVersion,4);
  assert.equal(JSON.parse(readRecoveryBackup(storage)).schemaVersion,2);
});
test("legacy V10 data is converted and backed up before the canonical state is stored",()=>{
  const storage=memoryStorage();
  const legacy={schemaVersion:10,accounts:[{id:"cash",name:"Carteira",type:"cash",openingBalanceCents:0}],transactions:[{id:"old",type:"income",amountCents:2500,date:"2026-12-01",accountId:"cash"}]};
  storage.setItem("porquinho.financeiro.v4",JSON.stringify(legacy));
  const result=loadState(storage);
  assert.equal(result.status,"legacy-imported");
  assert.equal(result.state.schemaVersion,4);
  assert.equal(result.state.transactions.length,1);
  assert.equal(result.state.financialWorkspace.legacySource.transactions.length,1);
  assert.equal(result.state.financialWorkspace.sourceMetadata.preservedRaw,true);
  assert.equal(JSON.parse(readRecoveryBackup(storage)).schemaVersion,10);
});
test("save rejects malformed states and restore validates before replacing existing data", () => {
  const storage = memoryStorage();
  const state = createEmptyState();
  saveState(state, storage);
  assert.throws(() => saveState({ schemaVersion:2, accounts:[], transactions:[] }, storage));
  assert.throws(() => restoreBackup({ schemaVersion:99 }, storage));
  assert.equal(JSON.parse(storage.getItem("financial-power.v1")).schemaVersion, 4);
  assert.equal(createAccount({id:"bank",name:"Banco",type:"bank"}).openingBalanceCents, 0);
});

test("schema migration reports the real source version and does not rewrite an already canonical state",()=>{
  const storage=memoryStorage();
  const old={schemaVersion:2,accounts:[{id:"cash",name:"Carteira",type:"cash",openingBalanceCents:0}],transactions:[],incomeSources:[],incomeOccurrences:[],commitments:[],recurrenceRules:[],creditCards:[],assets:[],budgets:[],shoppingLists:[],goals:[],projects:[],protectionPlans:[],auditLog:[],settings:{discipline:"balanced"}};
  storage.setItem("financial-power.v1",JSON.stringify(old));
  const migrated=loadState(storage);
  assert.equal(migrated.status,"migrated");
  const canonical=JSON.stringify(migrated.state);
  storage.setItem("financial-power.v1",canonical);
  let writes=0;
  const tracked={getItem:storage.getItem,setItem:(key,value)=>{writes++;storage.setItem(key,value);}};
  assert.equal(loadState(tracked).status,"loaded");
  assert.equal(writes,0);
});
test("storage rejects non-transfer destination references rather than accepting hidden ledger corruption",()=>{
  const storage=memoryStorage();
  const state=createEmptyState();
  state.transactions=[{id:"bad",type:"expense",status:"confirmed",amountCents:100,date:"2026-12-01",accountId:"cash",destinationAccountId:"cash"}];
  assert.throws(()=>saveState(state,storage),/não é transferência/i);
});


test("diagnostics detect invalid references and preserve the original data",()=>{
  const state=createEmptyState();
  state.transactions=[{id:"bad-transfer",type:"transfer",status:"confirmed",amountCents:100,date:"2026-12-01",accountId:"cash",destinationAccountId:"missing"}];
  const before=JSON.stringify(state);
  const result=diagnoseState(state);
  assert.equal(result.ok,false);
  assert.ok(result.issues.some(issue=>issue.code==="orphan-destination"));
  assert.equal(JSON.stringify(state),before);
});
test("diagnostics report malformed collections instead of crashing",()=>{
  const state=createEmptyState();
  state.transactions=null;
  const result=diagnoseState(state);
  assert.equal(result.ok,false);
  assert.ok(result.issues.some(issue=>issue.code==="collections"));
});
test("backup envelope metadata cannot be overwritten by state properties",async()=>{
  const state=createEmptyState();
  state.app="tampered";
  state.format="wrong";
  const backup=JSON.parse(await exportBackup(state).text());
  assert.equal(backup.app,"SPANTIAL");
  assert.equal(backup.format,"financial-power-backup");
  assert.ok(backup.exportedAt);
});

test("blocked browser storage produces a readable recovery error instead of crashing module startup",()=>{
  const blocked={getItem(){throw new Error("SecurityError: storage is blocked");},setItem(){throw new Error("SecurityError: storage is blocked");}};
  const result=loadState(blocked);
  assert.equal(result.status,"recovery-required");
  assert.match(result.warning,/storage is blocked/i);
  assert.throws(()=>saveState(createEmptyState(),blocked),/storage is blocked/i);
});

test("storage validates records across all operational workspace collections without banning legacy id-less records",()=>{
  const valid=createEmptyState();
  valid.financialWorkspace.goalRoadmaps=[{title:"Meta importada sem ID"}];
  assert.equal(validateState(valid),valid);
  const duplicate=createEmptyState();
  duplicate.financialWorkspace.goalRoadmaps=[{id:"same",title:"Primeira"},{id:"same",title:"Segunda"}];
  assert.throws(()=>validateState(duplicate),/Identificador duplicado em financialWorkspace\.goalRoadmaps/);
  const primitive=createEmptyState();
  primitive.financialWorkspace.goalRoadmaps=[null];
  assert.throws(()=>validateState(primitive),/Registo inválido em financialWorkspace\.goalRoadmaps/);
});
test("storage rejects duplicate IDs in canonical non-ledger collections",()=>{
  const state=createEmptyState();
  state.commitments=[{id:"rent",name:"Aluguel"},{id:"rent",name:"Outro"}];
  assert.throws(()=>validateState(state),/Identificador duplicado em commitments/);
});

test("financial profiles keep BRL and CAD records isolated", () => {
  const storage = memoryStorage();
  const brl = createEmptyState({ currency: "BRL" });
  brl.transactions.push({ id:"brl-entry", type:"expense", status:"confirmed", amountCents:12500, date:"2026-12-20", accountId:"cash", paymentMethod:null });
  saveState(brl, storage, "BRL");
  setActiveFinancialCurrency("CAD", storage);
  const cadLoaded = loadState(storage, "CAD");
  assert.equal(cadLoaded.status, "new-profile");
  assert.equal(cadLoaded.state.settings.currency, "CAD");
  assert.equal(cadLoaded.state.accounts[0].currency, "CAD");
  const cad = cadLoaded.state;
  cad.transactions.push({ id:"cad-entry", type:"expense", status:"confirmed", amountCents:2500, date:"2026-12-20", accountId:"cash", paymentMethod:null });
  saveState(cad, storage, "CAD");
  assert.equal(loadState(storage, "CAD").state.transactions[0].id, "cad-entry");
  assert.equal(loadState(storage, "BRL").state.transactions[0].id, "brl-entry");
  assert.throws(() => saveState(brl, storage, "CAD"), /não corresponde ao perfil/i);
});


test("creating CAD from a legacy installation preserves its existing BRL history", () => {
  const storage = memoryStorage();
  const legacyBRL = createEmptyState({ currency:"BRL" });
  legacyBRL.transactions.push({
    id:"legacy-brl-entry",type:"expense",status:"confirmed",amountCents:9900,
    date:"2026-12-19",accountId:"cash",paymentMethod:null
  });
  storage.setItem("financial-power.v1",JSON.stringify(legacyBRL));
  setActiveFinancialCurrency("CAD",storage);
  const cad = loadState(storage,"CAD");
  assert.equal(cad.status,"new-profile");
  assert.equal(cad.state.settings.currency,"CAD");
  assert.equal(cad.state.transactions.length,0);
  assert.equal(loadState(storage,"BRL").state.transactions[0].id,"legacy-brl-entry");
});


test("income receipts and commitment payments remain linked to their source records in the ledger", () => {
  const state=createEmptyState();
  state.incomeSources.push(createIncomeSource({
    id:"monthly-pay",name:"Monthly pay",frequency:"monthly",expectedAmountCents:180000
  }));
  const withIncome=recordIncomeOccurrence(state,{
    id:"pay-dec",sourceId:"monthly-pay",expectedDate:"2026-12-20",amountCents:180000
  });
  const received=confirmIncomeOccurrence(withIncome,"pay-dec",{
    accountId:"cash",date:"2026-12-20"
  });
  assert.equal(received.transactions[0].sourceId,"monthly-pay");
  assert.equal(received.transactions[0].incomeOccurrenceId,"pay-dec");

  const withCommitment=recordCommitment(received,{
    id:"rent-dec",name:"Rent",amountCents:80000,dueDate:"2026-12-22"
  });
  const paid=payCommitment(withCommitment,"rent-dec",{
    accountId:"cash",date:"2026-12-22"
  });
  const payment=paid.transactions.find(tx=>tx.commitmentId==="rent-dec");
  assert.ok(payment);
  assert.equal(payment.type,"expense");
});
