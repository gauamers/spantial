import { MODULES, getModule } from "./catalog.js";
import { loadState, blankState, saveState, parseMoney, money, makeId, todayISO, shiftDate } from "./core.js";
import { renderApp, renderFormModal } from "./views.js";

let state = loadState();
let route = "home";
const root = document.getElementById("app");

function notify(message,kind="success"){
 const node=document.querySelector(".toast-region");
 if(!node)return;
 node.textContent=message;
 node.dataset.kind=kind;
 node.classList.add("visible");
 clearTimeout(notify.timer);
 notify.timer=setTimeout(()=>node.classList.remove("visible"),3200);
}
function render(){
 root.innerHTML=renderApp(state,route);
 hydrateClientQuickEntry();
}
function hydrateClientQuickEntry(){
 const form=document.querySelector("[data-service-form]");
 if(!form)return;
 const select=form.querySelector('[name="clientId"]');
 const input=form.querySelector('[name="partAmount"]');
 const client=state.clients.find(x=>x.id===select?.value);
 if(input&&!input.value&&client?.defaultAmount){
  input.value=(client.defaultAmount/100).toFixed(2).replace(".",",");
 }
 updateServiceTotal();
}
function commit(mutator,message){
 const before=JSON.stringify(state);
 mutator(state);
 if(!saveState(state)){
  state=JSON.parse(before);
  render();
  notify("This change could not be saved on this device. Your previous data has been kept.","error");
  return false;
 }
 render();
 if(message)notify(message);
 return true;
}
function openForm(id,editing=""){
 const m=getModule(id);
 if(!m||!m.collection){notify("This area does not use a standard record form.","error");return;}
 document.querySelector(".modal-scrim")?.remove();
 document.body.insertAdjacentHTML("beforeend",renderFormModal(id,state,editing||null));
 document.querySelector(".modal-panel input, .modal-panel select")?.focus();
}
function closeModal(){ document.querySelector(".modal-scrim")?.remove(); }
function openConfirmation(id){
 const m=getModule(route);
 if(!m?.collection)return;
 const record=(state[m.collection]||[]).find(x=>x.id===id);
 if(!record)return;
 document.querySelector(".modal-scrim")?.remove();
 document.body.insertAdjacentHTML("beforeend",
 '<div class="modal-scrim" data-close-modal><section class="modal-panel confirm-panel" role="dialog" aria-modal="true" aria-labelledby="confirm-title"><p class="eyebrow">REVIEW THIS ACTION</p><h2 id="confirm-title">Delete this record?</h2><p><strong>'+escapeText(record.name||record.clientName||"Selected record")+'</strong> will be removed from this workspace. Related history may remain in the ledger.</p><footer class="form-actions"><button class="button quiet" data-close-modal>Keep record</button><button class="button danger" data-confirm-delete="'+escapeText(id)+'">Delete record</button></footer></section></div>');
}
function escapeText(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function amountModal(action,id,title){
 document.querySelector(".modal-scrim")?.remove();
 document.body.insertAdjacentHTML("beforeend",
 '<div class="modal-scrim" data-close-modal><section class="modal-panel compact-modal" role="dialog" aria-modal="true"><header class="modal-header"><div><p class="eyebrow">MONETA / PROGRESS</p><h2>'+title+'</h2><p>This updates your planning record, not a connected bank account.</p></div><button class="icon-close" data-close-modal>×</button></header><form data-amount-form data-action="'+action+'" data-id="'+escapeText(id)+'"><label class="field"><span>Amount to add</span><input name="amount" inputmode="decimal" placeholder="0,00" required></label><footer class="form-actions"><button type="button" class="button quiet" data-close-modal>Cancel</button><button class="button primary" type="submit">Save progress</button></footer></form></section></div>');
}
function normaliseForm(form){
 const mod=getModule(form.dataset.module), fd=new FormData(form), record={id:form.dataset.recordId||makeId(),updatedAt:new Date().toISOString()};
 for(const f of mod.fields){
  const [name,,type]=f, value=fd.get(name);
  if(type==="money")record[name]=parseMoney(value);
  else if(type==="number")record[name]=value===""?0:Number(value);
  else record[name]=String(value??"").trim();
 }
 record.notes=String(fd.get("notes")||"").trim();
 return record;
}
function saveRecord(form){
 const mod=getModule(form.dataset.module);
 if(!mod||!mod.collection)return;
 const record=normaliseForm(form), editing=Boolean(form.dataset.recordId);
 if(mod.collection==="paymentPlans"){
  record.installments=Math.max(1,Math.floor(record.installments));
  record.paidInstallments=Math.min(record.installments,Math.max(0,Math.floor(record.paidInstallments)));
  if(!record.nextDate)record.nextDate=shiftDate(record.startDate,record.frequency,record.paidInstallments);
 }
 if(mod.collection==="clients")record.active=true;
 if(mod.collection==="subscriptions")record.active=editing?(state.subscriptions.find(x=>x.id===record.id)?.active!==false):true;
 if(mod.collection==="bills")record.paid=editing?Boolean(state.bills.find(x=>x.id===record.id)?.paid):false;
 if(mod.collection==="incomeItems"||mod.collection==="expenses")record.accountId=record.accountId||state.accounts[0]?.id||"";
 if(mod.collection==="incomeItems"){record.kind="confirmed";record.source=record.source||"Manual entry";}
 if(mod.collection==="expenses")record.kind="confirmed";
 if(mod.collection==="goals"||mod.collection==="reserves"||mod.collection==="purchasePlans"){
  record.currentAmount=record.currentAmount||0;
  record.savedAmount=record.savedAmount||0;
 }
 if(mod.collection==="debts"){record.balance=Math.max(0,record.balance);record.minimumPayment=Math.max(0,record.minimumPayment);}
 if(mod.collection==="assets")record.value=Math.max(0,record.value);
 const collection=mod.collection;
 const ok=commit(s=>{
  const idx=s[collection].findIndex(x=>x.id===record.id);
  if(idx>=0)s[collection][idx]={...s[collection][idx],...record};
  else s[collection].push(record);
 },editing?"Record updated.":"Record saved.");
 if(ok)closeModal();
}
function addExpense(name,amount,date=todayISO(),accountId=state.accounts[0]?.id||"",referenceId=""){
 if(amount<=0)return;
 state.expenses.push({id:makeId(),name,amount,date,category:"other",accountId,kind:"confirmed",referenceId});
}
function addIncome(name,amount,date=todayISO(),accountId=state.accounts[0]?.id||"",source="Manual entry",referenceId=""){
 if(amount<=0)return;
 state.incomeItems.push({id:makeId(),name,amount,date,accountId,source,kind:"confirmed",referenceId});
}
function runAction(action,id){
 const result=commit(s=>{
  if(action==="plan-payment"){
   const p=s.paymentPlans.find(x=>x.id===id);
   if(!p||p.paidInstallments>=p.installments)return;
   addExpense(p.name+" · instalment",p.installmentAmount,todayISO(),state.accounts[0]?.id||"",p.id);
   p.paidInstallments+=1;
   p.nextDate=p.paidInstallments<p.installments?shiftDate(p.startDate,p.frequency,p.paidInstallments):"";
  }
  if(action==="visit-paid"){
   const v=s.clientVisits.find(x=>x.id===id);
   if(!v||v.status!=="scheduled")return;
   addIncome("Service · "+v.clientName,v.amount,v.date,v.accountId||state.accounts[0]?.id||"",v.details||"Client service",v.id);
   v.status="paid";v.incomeId=s.incomeItems[s.incomeItems.length-1]?.id||"";
  }
  if(action==="visit-cancel"){const v=s.clientVisits.find(x=>x.id===id);if(v&&v.status==="scheduled")v.status="cancelled";}
  if(action==="bill-paid"){
   const b=s.bills.find(x=>x.id===id);
   if(!b||b.paid)return;
   addExpense(b.name,b.amount,todayISO(),b.accountId||state.accounts[0]?.id||"",b.id);
   b.paid=true;
  }
  if(action==="debt-payment"){
   const d=s.debts.find(x=>x.id===id);
   if(!d||d.balance<=0||d.minimumPayment<=0)return;
   const amount=Math.min(d.balance,d.minimumPayment);
   addExpense("Debt payment · "+d.name,amount,todayISO(),state.accounts[0]?.id||"",d.id);
   d.balance-=amount;
  }
 },action==="plan-payment"?"Payment recorded.":action==="visit-paid"?"Service marked as received.":action==="visit-cancel"?"Service cancelled.":action==="bill-paid"?"Bill marked as paid.":"Debt payment recorded.");
 return result;
}
function updateServiceTotal(){
 const form=document.querySelector("[data-service-form]");
 if(!form)return;
 const values=[...form.querySelectorAll('[name="partAmount"]')].map(x=>parseMoney(x.value));
 const total=values.reduce((a,b)=>a+b,0);
 const output=form.querySelector("[data-service-total]");
 if(output)output.textContent=money(total);
}
function quoteValues(form){
 const lines=[...form.querySelectorAll(".quote-line")];
 const lineTotals=lines.map(line=>Math.round(parseMoney(line.querySelector('[name="unitPrice"]').value)*Math.max(0,Number(line.querySelector('[name="quantity"]').value)||0)));
 const base=lineTotals.reduce((a,b)=>a+b,0);
 const costs=parseMoney(form.querySelector('[name="costs"]')?.value||0);
 const margin=Math.max(0,Number(form.querySelector('[name="margin"]')?.value)||0);
 const total=Math.round((base+costs)*(1+margin/100));
 lines.forEach((line,i)=>{const out=line.querySelector("[data-line-total]");if(out)out.textContent=money(lineTotals[i]);});
 const output=form.querySelector("[data-quote-total]");if(output)output.textContent=money(total);
 return {lines,total,base,costs,margin};
}
function updateSimulator(){
 const form=document.querySelector(".simulator-form");
 if(!form)return;
 const price=parseMoney(form.querySelector('[data-sim="price"]').value);
 const count=Math.max(1,Math.floor(Number(form.querySelector('[data-sim="count"]').value)||1));
 const rate=Math.max(0,Number(form.querySelector('[data-sim="rate"]').value)||0);
 const total=Math.round(price*(1+rate/100));
 document.querySelector("[data-sim-result]").textContent=money(Math.round(total/count));
 document.querySelector("[data-sim-total]").textContent=money(total);
 document.querySelector("[data-sim-extra]").textContent=money(total-price);
 document.querySelector("[data-sim-count]")?.replaceChildren(String(count));
}
function exportBackup(){
 const payload=JSON.stringify({application:"MONETA",schemaVersion:1,exportedAt:new Date().toISOString(),data:state},null,2);
 const blob=new Blob([payload],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="moneta-backup-"+todayISO()+".json";a.click();URL.revokeObjectURL(url);
 notify("Backup prepared for download.");
}
document.addEventListener("click",event=>{
 const target=event.target.closest("button,[data-module],[data-nav],[data-open-form],[data-edit],[data-delete],[data-action],[data-close-modal]");
 if(!target)return;
 if(target.hasAttribute("data-close-modal")){
  if(target.classList.contains("modal-scrim")&&event.target!==target)return;
  closeModal();return;
 }
 if(target.dataset.nav){event.preventDefault();route=target.dataset.nav;render();window.scrollTo({top:0,behavior:"instant"});return;}
 if(target.dataset.module){route=target.dataset.module;render();window.scrollTo({top:0,behavior:"instant"});return;}
 if(target.dataset.openForm){openForm(target.dataset.openForm);return;}
 if(target.dataset.edit){
  const m=getModule(route);
  if(m?.collection)openForm(route,target.dataset.edit);
  return;
 }
 if(target.dataset.delete){openConfirmation(target.dataset.delete);return;}
 if(target.dataset.confirmDelete){
  const m=getModule(route),id=target.dataset.confirmDelete;
  if(m?.collection)commit(s=>{s[m.collection]=s[m.collection].filter(x=>x.id!==id);},"Record deleted.");
  closeModal();return;
 }
 if(target.hasAttribute("data-add-amount")){
  const holder=document.querySelector(".amount-parts");
  holder?.insertAdjacentHTML("beforeend",'<input name="partAmount" inputmode="decimal" placeholder="0,00">');
  return;
 }
 if(target.hasAttribute("data-add-quote-line")){
  const holder=document.querySelector(".quote-items");
  holder?.insertAdjacentHTML("beforeend",'<div class="quote-line"><input name="itemName" placeholder="Service item" value="Additional item"><input name="unitPrice" inputmode="decimal" placeholder="0,00"><input name="quantity" type="number" min=".01" step=".01" value="1"><b data-line-total>R$ 0,00</b><button type="button" data-remove-line>×</button></div>');
  quoteValues(document.querySelector("[data-quote-form]"));return;
 }
 if(target.hasAttribute("data-remove-line")){target.closest(".quote-line")?.remove();quoteValues(document.querySelector("[data-quote-form]"));return;}
 if(target.dataset.action==="export"){exportBackup();return;}
 if(target.dataset.action==="goal-contribute"||target.dataset.action==="reserve-contribute"||target.dataset.action==="purchase-contribute"){
  amountModal(target.dataset.action,target.dataset.id,"Add to your target");return;
 }
 if(target.dataset.action){runAction(target.dataset.action,target.dataset.id);}
});
document.addEventListener("submit",event=>{
 const form=event.target;
 if(form.matches("[data-record-form]")){event.preventDefault();saveRecord(form);return;}
 if(form.matches("[data-service-form]")){
  event.preventDefault();
  const fd=new FormData(form),client=state.clients.find(x=>x.id===fd.get("clientId"));
  const amount=[...fd.getAll("partAmount")].reduce((n,v)=>n+parseMoney(v),0);
  if(!client||amount<=0){notify("Choose a client and enter at least one amount.","error");return;}
  const ok=commit(s=>s.clientVisits.push({id:makeId(),clientId:client.id,clientName:client.name,date:String(fd.get("date")||todayISO()),details:String(fd.get("details")||"").trim(),amount,status:"scheduled",createdAt:new Date().toISOString()}),"Service added to the diary.");
  if(ok)render();
  return;
 }
 if(form.matches("[data-amount-form]")){
  event.preventDefault();
  const fd=new FormData(form),amount=parseMoney(fd.get("amount")),kind=form.dataset.action,id=form.dataset.id;
  if(amount<=0){notify("Enter an amount greater than zero.","error");return;}
  const ok=commit(s=>{
   if(kind==="goal-contribute"){const x=s.goals.find(y=>y.id===id);if(x)x.currentAmount+=amount;}
   if(kind==="reserve-contribute"){const x=s.reserves.find(y=>y.id===id);if(x)x.currentAmount+=amount;}
   if(kind==="purchase-contribute"){const x=s.purchasePlans.find(y=>y.id===id);if(x)x.savedAmount+=amount;}
  },"Progress updated.");
  if(ok)closeModal();return;
 }
 if(form.matches("[data-quote-form]")){
  event.preventDefault();
  const values=quoteValues(form),name=String(new FormData(form).get("name")||"").trim();
  if(!name||values.total<=0){notify("Add a job name and at least one priced item.","error");return;}
  commit(s=>s.quotes.push({id:makeId(),name,date:todayISO(),total:values.total,items:values.lines.length,base:values.base,costs:values.costs,margin:values.margin}),"Quote saved.");
  return;
 }
});
document.addEventListener("change",event=>{
 if(event.target.matches('[data-service-form] [name="clientId"]')){
  const form=event.target.closest("[data-service-form]");
  const client=state.clients.find(x=>x.id===event.target.value);
  const input=form?.querySelector('[name="partAmount"]');
  if(input&&client?.defaultAmount)input.value=(client.defaultAmount/100).toFixed(2).replace(".",",");
  updateServiceTotal();
 }
});
document.addEventListener("input",event=>{
 if(event.target.matches('[name="partAmount"]'))updateServiceTotal();
 if(event.target.closest("[data-quote-form]"))quoteValues(event.target.closest("[data-quote-form]"));
 if(event.target.matches("[data-sim]"))updateSimulator();
});
window.addEventListener("storage",event=>{
 if(event.key==="moneta.manual-finance.v1"){state=loadState();render();notify("Workspace refreshed from browser storage.");}
});
if(!state.accounts.length)state.accounts.push({id:"main-account",name:"Everyday account",type:"current",openingBalance:0,createdAt:new Date().toISOString()});
if(!localStorage.getItem("moneta.manual-finance.v1"))saveState(state);
render();
if(route==="instalment-simulator")updateSimulator();
