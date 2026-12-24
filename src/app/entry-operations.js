import { currentLocalISODate } from "../domain/core/ledger.js";
import { renderModalShell } from "./forms/modal-shell.js";
// Coordinates create-entry and quick financial action dialogs. Domain rules remain in application/domain commands.
export function createEntryOperationsController(dependencies) {
  const {
    getState, setState, save, render, descriptors, $, view, fieldHtml,
    INCOME_CATEGORIES, EXPENSE_CATEGORIES, esc, toCents,
    addTransaction, addIncomeForecast, addIncomeSource, addProtectionPlan,
    addBudget, addCommitment, addRecurrence, addShoppingList, createAccount,
    addGoal, addCreditCard, acquireAsset, addProject,
    getCardCycleStatements, money, payCommitment, confirmIncomeOccurrence,
    generateRecurringTransaction, purchaseShoppingItem, contributeToGoal,
    withdrawFromGoal, payCreditCard, purchaseOnCreditCard,
    document, requestAnimationFrame
  } = dependencies;
  let state = getState();

function openForm(kind){
  state = getState();
  const descriptor=descriptors[kind];
  if(!descriptor)return;
  const d=descriptor;
  const returnFocus=document.activeElement;
  const density=descriptor.fields.length<=4?"compact":descriptor.fields.length<=8?"standard":"wide";
  const markup=renderModalShell({
    backdropId:"modal",
    dialogId:"record-form",
    closeId:"close-modal",
    title:"Novo registo",
    titleId:"record-form-heading",
    dialogTag:"form",
    dialogClass:"entry-record-dialog",
    density,
    body:descriptor.fields.map(fieldHtml).join(""),
    footer:'<p class="form-error" id="form-error" role="alert" aria-live="polite"></p>' +
      '<button type="submit" class="primary-button block">Guardar</button>'
  });
  view.insertAdjacentHTML("afterbegin",markup);
  const modal=$("#modal");
  const form=$("#record-form");
  const transactionType=$("#record-form [name=type]");const transactionCategory=$("#record-form [name=categoryId]");const destinationAccount=$("#record-form [name=destinationAccountId]");const paymentMethod=$("#record-form [name=paymentMethod]");if(transactionType&&transactionCategory){const updateCategoryOptions=()=>{const transfer=transactionType.value==="transfer";transactionCategory.closest("label").hidden=transfer;if(paymentMethod?.closest("label"))paymentMethod.closest("label").hidden=transfer;if(transfer&&paymentMethod){paymentMethod.value="";paymentMethod.dispatchEvent(new Event("change",{bubbles:true}));}if(destinationAccount?.closest("label"))destinationAccount.closest("label").hidden=!transfer;const choices=transactionType.value==="income"?INCOME_CATEGORIES:EXPENSE_CATEGORIES;transactionCategory.innerHTML='<option value="">Seleccionar categoria</option>'+choices.map(([id,label])=>'<option value="'+esc(id)+'">'+esc(label)+'</option>').join("");transactionCategory.value="";transactionCategory.dispatchEvent(new Event("change",{bubbles:true}));};transactionType.addEventListener("change",updateCategoryOptions);updateCategoryOptions();}$("#close-modal").onclick=()=>{modal.remove();returnFocus?.focus?.({preventScroll:true});};$("#record-form").onsubmit=e=>{e.preventDefault();try{const f=new FormData(e.currentTarget),v=Object.fromEntries(f.entries());const cents=k=>toCents(v[k]??"0");let next=state;
switch(d.kind || kind){
case"transaction":next=addTransaction(state,{type:v.type,status:v.status,description:v.description,categoryId:v.categoryId||null,paymentMethod:v.paymentMethod||null,amountCents:cents("amount"),date:v.date,accountId:v.accountId,destinationAccountId:v.type==="transfer"?v.destinationAccountId:null});break;
case"incomeOccurrence":next=addIncomeForecast(state,{sourceId:v.sourceId,expectedDate:v.expectedDate,amountCents:cents("amount"),});break;
case"incomeSource":next=addIncomeSource(state,{name:v.name,kind:v.kind,frequency:v.frequency,expectedAmountCents:cents("expectedAmount"),expectedDay:v.expectedDay?Number(v.expectedDay):null});break;
case"protection":next=addProtectionPlan(state,{name:v.name,targetCents:cents("target"),reserveAccountId:v.reserveAccountId,monthlyEssentialCents:cents("monthlyEssential")});break;
case"budget":next=addBudget(state,{name:v.name,categoryId:v.categoryId,limitCents:cents("limit"),month:v.month});break;
case"commitment":next=addCommitment(state,{name:v.name,amountCents:cents("amount"),dueDate:v.dueDate,categoryId:v.categoryId,accountId:v.accountId});break;
case"recurrence":next=addRecurrence(state,{name:v.name,type:v.type,amountCents:cents("amount"),accountId:v.accountId,frequency:v.frequency,startDate:v.startDate});break;
case"shopping":next=addShoppingList(state,{name:v.name,items:v.itemName?[{name:v.itemName,quantity:Number(v.quantity)||1,estimatedUnitCents:cents("unitPrice")}]:[]});break;
case"account":next={...state,accounts:[...state.accounts,createAccount({name:v.name,type:v.type,openingBalanceCents:cents("balance"),currency:state.settings?.currency??"BRL"})]};break;
case"goal":next=addGoal(state,{name:v.name,targetCents:cents("target"),reserveAccountId:v.reserveAccountId,deadline:v.deadline||null});break;
case"card":next=addCreditCard(state,{name:v.name,issuer:v.issuer,purpose:v.purpose,isPrimary:v.isPrimary==="true",limitCents:cents("limit"),closingDay:Number(v.closingDay),dueDay:Number(v.dueDay),revolvingMonthlyPercent:Number(v.revolvingMonthlyPercent||0),lateFeeCents:cents("lateFee")});break;
case"asset":next=acquireAsset(state,{name:v.name,kind:v.kind,acquiredAt:v.acquiredAt,acquisitionValueCents:cents("acquisitionValue"),currentValueCents:cents("currentValue"),accountId:v.accountId});break;
case"project":next=addProject(state,{name:v.name,budgetCents:cents("budget"),startDate:v.startDate,targetDate:v.targetDate||null});break;

}state=next;setState(state);save();render();}catch(err){$("#form-error").textContent=err.message;}};}

function openQuickAction(kind,id){
  state = getState();
 const accounts=state.accounts.filter(account=>account.type!=="credit");
 const goal=(kind==="goal"||kind==="goal-withdraw")?state.goals.find(item=>item.id===id):null;
 if((kind==="goal"||kind==="goal-withdraw")&&!goal)throw new Error("Meta não encontrada.");
 const accountChoices=kind==="goal-withdraw"?accounts.filter(account=>account.id!==goal.reserveAccountId):accounts;
 const options=accountChoices.map(account=>'<option value="'+esc(account.id)+'">'+esc(account.name)+'</option>').join("");
 let fields='<label>Data<input name="date" type="date" value="'+currentLocalISODate()+'" required></label>';
 if(["commitment","income","shopping","goal","card-payment"].includes(kind)){
  fields='<label>Conta<select name="accountId" required>'+options+'</select></label>'+fields;
 }
 if(kind==="goal-withdraw"){
  fields='<label>Conta de destino<select name="accountId" required>'+options+'</select></label>'+fields;
 }
 if(kind==="card-payment"){
  const card=state.creditCards.find(item=>item.id===id);
  const statements=card?getCardCycleStatements(card,state.transactions):[];
  fields+='<label>Factura a liquidar<select name="statementCycleId"><option value="">Mais antiga primeiro (FIFO)</option>'+statements.filter(item=>item.remainingCents>0).map(item=>'<option value="'+esc(item.id)+'">Fecho '+esc(item.closingDate)+' · em aberto '+money(item.remainingCents)+'</option>').join("")+'</select></label>';
 }
 if(["goal","goal-withdraw","card-payment"].includes(kind))fields+='<label>Valor (R$)<input name="amount" inputmode="decimal" required></label>';
 if(kind==="card-purchase")fields+='<label>Valor (R$)<input name="amount" inputmode="decimal" required></label><label>Descrição<input name="description" required></label>';
 const title=kind==="goal-withdraw"?"Resgatar da meta":"Confirmar operação";
 const returnFocus=document.activeElement;
 const density=fields.match(/<label\b/g)?.length>4?"standard":"compact";
 const markup=renderModalShell({
  backdropId:"quick-modal",
  dialogId:"quick-form",
  closeId:"quick-close",
  title,
  titleId:"quick-heading",
  dialogTag:"form",
  dialogClass:"quick-action-dialog",
  density,
  body:fields,
  footer:'<p class="form-error" id="quick-error" role="alert" aria-live="assertive" tabindex="-1"></p>' +
   '<button type="submit" class="primary-button block">Confirmar</button>'
 });
 view.insertAdjacentHTML("afterbegin",markup);
 const modal=$("#quick-modal"),form=$("#quick-form");
 const close=()=>{
  setState(state);
  document.removeEventListener("keydown",onQuickKeydown);
  modal.remove();
  if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
 };
 const onQuickKeydown=event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close();return;}
  if(event.key!=="Tab")return;
  const focusable=[...form.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(element=>element.getClientRects().length);
  if(!focusable.length)return;
  const first=focusable[0],last=focusable[focusable.length-1];
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 };
 $("#quick-close").onclick=close;
 document.addEventListener("keydown",onQuickKeydown);
 $("#quick-close").focus({preventScroll:true});
 form.onsubmit=e=>{e.preventDefault();try{
  const v=Object.fromEntries(new FormData(e.currentTarget).entries());
  if(kind==="commitment")state=payCommitment(state,id,{accountId:v.accountId,date:v.date});
  if(kind==="income")state=confirmIncomeOccurrence(state,id,{accountId:v.accountId,date:v.date});
  if(kind==="recurrence")state=generateRecurringTransaction(state,id,v.date);
  if(kind==="shopping"){const pair=id.split("|");state=purchaseShoppingItem(state,pair[0],pair[1],{accountId:v.accountId,date:v.date});}
  if(kind==="goal")state=contributeToGoal(state,id,{fromAccountId:v.accountId,amountCents:toCents(v.amount),date:v.date});
  if(kind==="goal-withdraw")state=withdrawFromGoal(state,id,{toAccountId:v.accountId,amountCents:toCents(v.amount),date:v.date});
  if(kind==="card-payment")state=payCreditCard(state,id,{fromAccountId:v.accountId,amountCents:toCents(v.amount),date:v.date,statementCycleId:v.statementCycleId||null});
  if(kind==="card-purchase")state=purchaseOnCreditCard(state,id,{amountCents:toCents(v.amount),date:v.date,description:v.description});
  document.removeEventListener("keydown",onQuickKeydown);
  modal.remove();
  save();render();
 }catch(err){$("#quick-error").textContent=err.message;$("#quick-error").focus({preventScroll:true});}};
}


/* Calendário próprio: mantém o valor ISO no formulário sem abrir o selector do navegador. */
initialiseNativeFormControls();

const MODULE_USAGE_KEY="spantial.module-usage.v1";
const MODULE_RECENT_KEY="spantial.module-recent.v1";
const TUTORIAL_RECENT_KEY="spantial.tutorial-recent.v1";
const learningCatalog=getLearningCatalog();
let commandTutorial=null;
let backgroundLocked=false;
let menuScrollPosition=0;
let previousBodyStyle=null;
let tutorialFilter="tracks";
const MODULE_GROUPS=[
 {title:"Panorama e inteligência",description:"Leia a situação actual e explore o que pode acontecer.",ids:["overview","intelligence"]},
 {title:"Rendimentos e movimentos",description:"Organize entradas, fontes de trabalho e movimentações.",ids:["cashflow","occasional-income","income-work"]},
 {title:"Planeamento e compromissos",description:"Distribua limites, acompanhe obrigações e datas recorrentes.",ids:["budget","commitments","routines","calendar"]},
 {title:"Protecção e património",description:"Cuide das reservas, metas, crédito e bens.",ids:["financial-protection","vault","goals-projects","credit-assets"]},
 {title:"Compras e administração",description:"Planeie aquisições e mantenha o sistema íntegro.",ids:["shopping","administration"]}
];
const MODULE_DESCRIPTIONS={
 overview:"O panorama, os indicadores e a actividade financeira.",
 intelligence:"Previsões, cenários, anomalias e análise de decisões.",
 cashflow:"O livro de receitas, despesas e transferências.",
 "occasional-income":"Recebimentos pontuais, reembolsos e entradas avulsas.",
 "income-work":"Empregos, salários, propostas e rendimentos autónomos.",
 "financial-protection":"Reservas de emergência e planos de protecção.",
 budget:"Limites, envelopes e distribuição do dinheiro.",
 commitments:"Contas, vencimentos e obrigações financeiras.",
 routines:"Assinaturas, recorrências e reposições programadas.",
 calendar:"Datas críticas, recebimentos e vencimentos.",
 shopping:"Listas, produtos, stock e comparação de compras.",
 vault:"Contas, reservas, aportes e levantamentos.",
 "goals-projects":"Metas, etapas, custos e projectos.",
 "credit-assets":"Cartões, empréstimos, activos e património.",
 administration:"Configurações, categorias, backups e integridade."
};

  return Object.freeze({ openForm, openQuickAction });
}
