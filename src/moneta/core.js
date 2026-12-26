export const STORAGE_KEY = "moneta.manual-finance.v1";
export const todayISO = () => {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0,10);
};
export const makeId = () => globalThis.crypto?.randomUUID?.() ?? `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`;
export const parseMoney = value => {
  if (typeof value === "number") return Math.round(value * 100);
  let text = String(value ?? "").trim().replace(/[^0-9,.-]/g,"");
  if (!text) return 0;
  if (text.includes(",") && text.includes(".")) text = text.replace(/\./g,"").replace(",",".");
  else if (text.includes(",")) text = text.replace(",",".");
  const amount = Number(text);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
};
export const money = cents => new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format((Number(cents)||0)/100);
export const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
export const blankState = () => ({
  version:1, currency:"BRL", createdAt:new Date().toISOString(),
  accounts:[], incomeItems:[], expenses:[], paymentPlans:[], clients:[], clientVisits:[],
  incomeSources:[], budgets:[], bills:[], subscriptions:[], goals:[], reserves:[],
  debts:[], purchasePlans:[], assets:[], quotes:[]
});
export function loadState(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return blankState();
    const data = JSON.parse(raw);
    const base = blankState();
    for (const key of Object.keys(base)) {
      if (key === "version" || key === "currency" || key === "createdAt") continue;
      if (Array.isArray(data?.[key])) base[key] = data[key];
    }
    base.version = 1;
    base.currency = "BRL";
    base.createdAt = data?.createdAt || base.createdAt;
    return base;
  } catch {
    return blankState();
  }
}
export function saveState(state){
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}
export const addDays = (date, amount) => {
  const d = new Date(`${date || todayISO()}T12:00:00`);
  d.setDate(d.getDate() + amount);
  return d.toISOString().slice(0,10);
};
export function shiftDate(date, frequency, multiplier=1){
  const d = new Date(`${date || todayISO()}T12:00:00`);
  if (frequency === "weekly") d.setDate(d.getDate()+7*multiplier);
  else if (frequency === "fortnightly") d.setDate(d.getDate()+14*multiplier);
  else if (frequency === "quarterly") d.setMonth(d.getMonth()+3*multiplier);
  else if (frequency === "yearly") d.setFullYear(d.getFullYear()+multiplier);
  else if (frequency === "monthly") d.setMonth(d.getMonth()+multiplier);
  else if (frequency === "biweekly") d.setDate(d.getDate()+14*multiplier);
  else d.setMonth(d.getMonth()+multiplier);
  return d.toISOString().slice(0,10);
}
export function accountBalances(state){
  return state.accounts.map(account => {
    const opening = Number(account.openingBalance)||0;
    const incoming = state.incomeItems.filter(item => item.accountId === account.id).reduce((sum,item)=>sum+(Number(item.amount)||0),0);
    const outgoing = state.expenses.filter(item => item.accountId === account.id).reduce((sum,item)=>sum+(Number(item.amount)||0),0);
    return {...account, balance:opening+incoming-outgoing};
  });
}
export function totalBalance(state){ return accountBalances(state).reduce((sum,item)=>sum+item.balance,0); }
export function monthBounds(month=todayISO().slice(0,7)){
  const start = `${month}-01`;
  const endDate = new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0);
  const end = `${month}-${String(endDate.getDate()).padStart(2,"0")}`;
  return {start,end};
}
export function monthActivity(state, month=todayISO().slice(0,7)){
  const {start,end}=monthBounds(month);
  const income=state.incomeItems.filter(x=>x.date>=start&&x.date<=end).reduce((s,x)=>s+x.amount,0);
  const expenses=state.expenses.filter(x=>x.date>=start&&x.date<=end).reduce((s,x)=>s+x.amount,0);
  return {income,expenses,net:income-expenses};
}
export function forecastRows(state, days=90){
  const start=todayISO(), end=addDays(start,days), rows=[];
  const push=(date,type,name,amount,source)=>{if(date>=start&&date<=end)rows.push({date,type,name,amount:Number(amount)||0,source});};
  for(const item of state.incomeSources){
    let date=item.nextDate;
    for(let i=0;i<12&&date&&date<=end;i++){push(date,"in",item.name,item.amount,"Income source");date=shiftDate(date,item.frequency);}
  }
  const scheduledClientDates=new Set(state.clientVisits.filter(x=>x.status==="scheduled").map(x=>x.clientId+"|"+x.date));
  for(const client of state.clients.filter(x=>x.active!==false&&x.nextDate)){
    let date=client.nextDate;
    for(let i=0;i<12&&date&&date<=end;i++){
      if(!scheduledClientDates.has(client.id+"|"+date))push(date,"in",client.name,client.defaultAmount||0,"Client estimate");
      date=shiftDate(date,client.frequency==="on-demand"?"monthly":client.frequency);
    }
  }
  for(const visit of state.clientVisits.filter(x=>x.status==="scheduled")) push(visit.date,"in",`Service: ${visit.clientName}`,visit.amount,"Scheduled service");
  for(const plan of state.paymentPlans){
    let date=plan.nextDate||shiftDate(plan.startDate,plan.frequency,Number(plan.paidInstallments)||0);
    const remaining=Math.max(0,(Number(plan.installments)||0)-(Number(plan.paidInstallments)||0));
    for(let i=0;i<Math.min(remaining,24)&&date&&date<=end;i++){push(date,"out",plan.name,plan.installmentAmount,"Payment plan");date=shiftDate(date,plan.frequency);}
  }
  for(const bill of state.bills.filter(x=>!x.paid)) push(bill.dueDate,"out",bill.name,bill.amount,"Bill");
  for(const sub of state.subscriptions.filter(x=>x.active!==false)){
    let date=sub.renewalDate;
    for(let i=0;i<5&&date&&date<=end;i++){push(date,"out",sub.name,sub.amount,"Subscription");date=shiftDate(date,sub.frequency);}
  }
  return rows.sort((a,b)=>a.date.localeCompare(b.date));
}
export const categorySpend = (state, category) => state.expenses.filter(x=>x.category===category && x.date.slice(0,7)===todayISO().slice(0,7)).reduce((s,x)=>s+x.amount,0);
export const monthLabel = month => new Intl.DateTimeFormat("en-CA",{month:"long",year:"numeric"}).format(new Date(`${month}-01T12:00:00`));
