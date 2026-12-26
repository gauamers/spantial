const WEIGHT_UNITS = Object.freeze({ g:"weight", kg:"weight" });
const VOLUME_UNITS = Object.freeze({ ml:"volume", l:"volume" });
const COUNT_UNITS = Object.freeze({ each:"count", pack:"count" });

export function unitFamily(unit){
  return WEIGHT_UNITS[unit]||VOLUME_UNITS[unit]||COUNT_UNITS[unit]||null;
}
export function normalizePackageQuantity(quantity,unit){
  const amount=Number(quantity);
  if(!Number.isFinite(amount)||amount<=0)return null;
  if(unit==="kg")return {family:"weight",baseQuantity:amount,baseUnit:"kg",unitLabel:"per kg"};
  if(unit==="g")return {family:"weight",baseQuantity:amount/1000,baseUnit:"kg",unitLabel:"per kg"};
  if(unit==="l")return {family:"volume",baseQuantity:amount,baseUnit:"l",unitLabel:"per litre"};
  if(unit==="ml")return {family:"volume",baseQuantity:amount/1000,baseUnit:"l",unitLabel:"per litre"};
  if(unit==="each"||unit==="pack")return {family:"count",baseQuantity:amount,baseUnit:"each",unitLabel:"per item"};
  return null;
}
export function calculateUnitPrice(priceCents,packageQuantity,packageUnit){
  const normalized=normalizePackageQuantity(packageQuantity,packageUnit);
  const price=Number(priceCents);
  if(!normalized||!Number.isFinite(price)||price<0)return null;
  return {
    family:normalized.family,baseUnit:normalized.baseUnit,unitLabel:normalized.unitLabel,
    quantity:normalized.baseQuantity,pricePerBaseUnitCents:price/normalized.baseQuantity
  };
}
export function latestProductObservation(state,productId){
  return (state.priceObservations||[]).filter(item=>item.productId===productId)
    .sort((a,b)=>(b.date||"").localeCompare(a.date||""))[0]||null;
}
export function productPriceTrend(state,productId){
  const observations=(state.priceObservations||[]).filter(item=>item.productId===productId&&Number(item.priceCents)>0)
    .sort((a,b)=>(a.date||"").localeCompare(b.date||""));
  if(observations.length<2)return {available:false,changePercent:null,count:observations.length};
  const previous=observations.at(-2),latest=observations.at(-1);
  const a=calculateUnitPrice(previous.priceCents,previous.packageQuantity,previous.packageUnit);
  const b=calculateUnitPrice(latest.priceCents,latest.packageQuantity,latest.packageUnit);
  if(!a||!b||a.family!==b.family)return {available:false,changePercent:null,count:observations.length};
  return {available:true,changePercent:((b.pricePerBaseUnitCents-a.pricePerBaseUnitCents)/a.pricePerBaseUnitCents)*100,previous,latest,count:observations.length};
}
export function buildEssentialBasket(state){
  const products=(state.products||[]).filter(product=>product.essential&&Number(product.expectedMonthlyPacks)>0);
  const rows=products.map(product=>{
    const latest=latestProductObservation(state,product.id);
    if(!latest)return {...product,latest:null,monthlyEstimateCents:null};
    return {...product,latest,monthlyEstimateCents:Math.round(Number(product.expectedMonthlyPacks)*Number(latest.priceCents))};
  });
  const complete=rows.filter(item=>item.monthlyEstimateCents!==null);
  return {
    rows,totalCents:complete.reduce((sum,item)=>sum+item.monthlyEstimateCents,0),
    completeCount:complete.length,missingCount:rows.length-complete.length,
    essentialCount:rows.length
  };
}
export function compareProductStores(state,productId){
  const observations=(state.priceObservations||[]).filter(item=>item.productId===productId);
  const byStore=new Map();
  for(const item of observations){
    const unit=calculateUnitPrice(item.priceCents,item.packageQuantity,item.packageUnit);
    if(!unit)continue;
    const store=item.store||"Store not specified";
    if(!byStore.has(store)||item.date>byStore.get(store).date){
      byStore.set(store,{store,date:item.date,priceCents:item.priceCents,pricePerBaseUnitCents:unit.pricePerBaseUnitCents,unitLabel:unit.unitLabel,brandLabel:item.brandLabel||""});
    }
  }
  return [...byStore.values()].sort((a,b)=>a.pricePerBaseUnitCents-b.pricePerBaseUnitCents);
}
export function shoppingListTotals(list){
  const items=list?.items||[];
  const planned=items.reduce((sum,item)=>sum+(Number(item.quantity)||0)*(Number(item.unitPriceCents)||0),0);
  const purchased=items.filter(item=>item.purchased).reduce((sum,item)=>sum+(Number(item.quantity)||0)*(Number(item.actualUnitPriceCents??item.unitPriceCents)||0),0);
  return {plannedCents:planned,purchasedCents:purchased,itemCount:items.length,purchasedCount:items.filter(item=>item.purchased).length};
}
export function householdExpenseSummary(state,profile,month){
  const members=(profile?.members||[]).filter(member=>member.active!==false);
  const ownerId=members.find(member=>member.isOwner)?.id||members[0]?.id||"";
  const start=month+"-01";
  const next=new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate();
  const end=month+"-"+String(next).padStart(2,"0");
  const monthExpenses=(state.expenses||[]).filter(item=>item.date>=start&&item.date<=end);
  const openBills=(state.bills||[]).filter(item=>!item.paid);
  const shared=monthExpenses.filter(item=>item.allocation==="shared");
  const individual=monthExpenses.filter(item=>item.allocation!=="shared");
  return members.map(member=>{
    const paid=monthExpenses.filter(item=>(item.memberId||ownerId)===member.id).reduce((sum,item)=>sum+(Number(item.amount)||0),0);
    const direct=individual.filter(item=>(item.memberId||ownerId)===member.id).reduce((sum,item)=>sum+(Number(item.amount)||0),0);
    const share=members.length?shared.reduce((sum,item)=>sum+(Number(item.amount)||0)/members.length,0):0;
    const responsibilities=openBills.filter(item=>item.memberId===member.id).reduce((sum,item)=>sum+(Number(item.amount)||0),0);
    return {member,paidCents:paid,allocatedCents:Math.round(direct+share),sharedShareCents:Math.round(share),responsibleBillsCents:responsibilities};
  });
}
