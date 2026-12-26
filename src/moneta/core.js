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
  const d = new Date((date || todayISO())+"T12:00:00");
  if (!Number.isFinite(d.getTime())) return todayISO();
  if (frequency === "weekly") d.setDate(d.getDate()+7*multiplier);
  else if (frequency === "fortnightly" || frequency === "biweekly") d.setDate(d.getDate()+14*multiplier);
  else {
    const months = frequency === "quarterly" ? 3*multiplier : frequency === "yearly" ? 12*multiplier : multiplier;
    const target = d.getFullYear()*12 + d.getMonth() + months;
    const year = Math.floor(target/12), month = ((target%12)+12)%12;
    const day = Math.min(d.getDate(),new Date(year,month+1,0).getDate());
    d.setFullYear(year,month,day);
  }
  return String(d.getFullYear())+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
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
    const anchor=item.nextDate;
    for(let i=0;i<12&&anchor;i++){
      const date=shiftDate(anchor,item.frequency,i);
      if(date>end)break;
      push(date,"in",item.name,item.amount,"Income source");
    }
  }
  const scheduledClientDates=new Set(state.clientVisits.filter(x=>x.status==="scheduled").map(x=>x.clientId+"|"+x.date));
  for(const client of state.clients.filter(x=>x.active!==false&&x.nextDate)){
    const anchor=client.nextDate;
    for(let i=0;i<12&&anchor;i++){
      const date=shiftDate(anchor,client.frequency==="on-demand"?"monthly":client.frequency,i);
      if(date>end)break;
      if(!scheduledClientDates.has(client.id+"|"+date))push(date,"in",client.name,client.defaultAmount||0,"Client estimate");
    }
  }
  for(const visit of state.clientVisits.filter(x=>x.status==="scheduled")) push(visit.date,"in",`Service: ${visit.clientName}`,visit.amount,"Scheduled service");
  for(const plan of state.paymentPlans){
    const paid=Math.max(0,Number(plan.paidInstallments)||0);
    const expectedNext=shiftDate(plan.startDate,plan.frequency,paid);
    const customNext=Boolean(plan.nextDate&&plan.nextDate!==expectedNext);
    const anchor=customNext?plan.nextDate:plan.startDate;
    const remaining=Math.max(0,(Number(plan.installments)||0)-paid);
    for(let i=0;i<Math.min(remaining,24)&&anchor;i++){
      const date=shiftDate(anchor,plan.frequency,customNext?i:paid+i);
      if(date>end)break;
      push(date,"out",plan.name,plan.installmentAmount,"Payment plan");
    }
  }
  for(const bill of state.bills.filter(x=>!x.paid)) push(bill.dueDate,"out",bill.name,bill.amount,"Bill");
  for(const sub of state.subscriptions.filter(x=>x.active!==false)){
    const anchor=sub.renewalDate;
    for(let i=0;i<5&&anchor;i++){
      const date=shiftDate(anchor,sub.frequency,i);
      if(date>end)break;
      push(date,"out",sub.name,sub.amount,"Subscription");
    }
  }
  return rows.sort((a,b)=>a.date.localeCompare(b.date));
}
export const categorySpend = (state, category, period="monthly") => {
  const today=todayISO();
  const start=period==="weekly"?addDays(today,-6):today.slice(0,7)+"-01";
  return state.expenses.filter(x=>x.category===category&&x.date>=start&&x.date<=today).reduce((s,x)=>s+x.amount,0);
};
export const monthLabel = month => new Intl.DateTimeFormat("en-CA",{month:"long",year:"numeric"}).format(new Date(`${month}-01T12:00:00`));
