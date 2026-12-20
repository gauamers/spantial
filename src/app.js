import { formatMoney, toCents } from "./domain/core/money.js";
import { calculateBalances, summarize } from "./domain/core/ledger.js";
import { loadState, saveState, exportBackup, restoreBackup, diagnoseState } from "./infrastructure/storage.js";
import { createEmptyState, appendAudit } from "./domain/core/financial-state.js";
import { MODULES, assertModuleRegistry } from "./app/module-registry.js";
import { getLearningCatalog, fieldGuidance } from "./app/learning-center.js";
import { EMPLOYMENT_TYPES, DISCIPLINE_MODES, TRANSACTION_CATEGORIES, EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS } from "./domain/finance-catalog.js";
import { readFinancialProfile, updateFinancialProfile } from "./domain/financial-profile.js";
import { renderWorkspace, getWorkspacePanel, getWorkspaceItems } from "./app/workspace-ui.js";
import { addCreditCard, addAsset, addRecurrence, addShoppingList, addGoal, addProject, addProtectionPlan, addBudget, addIncomeSource, addIncomeForecast, addCommitment, addTransaction, acquireAsset, purchaseOnCreditCard, payCreditCard, contributeToGoal, withdrawFromGoal, budgetUsage, projectUsage, assetNetWorth, recordProjectExpense, revalueAsset, setCreditCardActive, recordUtilityBillPayment, generateRecurringTransaction, purchaseShoppingItem } from "./application/advanced-commands.js";
import { createAccount } from "./domain/core/accounts.js";
import { createIncomeOccurrence } from "./domain/planning/income.js";
import { createCommitment } from "./domain/planning/commitments.js";
import { assessProtection, cardAvailableLimit, cardStatement } from "./domain/credit/advanced-finance.js";
import { buildFinancialSnapshot } from "./domain/analytics/financial-snapshot.js";
import { previewLegacyImport, validateLegacyImport } from "./domain/migration/legacy-import.js";
import { confirmIncomeOccurrence, payCommitment } from "./application/commands/financial-commands.js";
import { generateAllDueRecurrences, createInstallmentPlan, recordStockMovement, forecastCashFlow, simulateDebtAmortization } from "./domain/operations/advanced-operations.js";
import { applyCardFinanceCharges, rolloverOverdueUtilityBills, recordMeterReading, reconcileUtilityBillToMeter, getCardCycleStatements, receiveInventoryBatch, consumeInventoryFEFO, reverseTransactionWithAudit, editTransactionWithAudit } from "./domain/operations/reconciliation.js";

assertModuleRegistry();
const loaded=loadState();
let recoveryBlocked=loaded.status==="recovery-required";
let state=loaded.state ?? createEmptyState();
let active="overview";
let learningOpen=false;
let month=new Date().toISOString().slice(0,7);
const $=(s,r=document)=>r.querySelector(s);
const view=$("#view");
const money=n=>formatMoney(n);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const TEXT_SIZE_KEY="spantial.readability-size.v1";
const TEXT_SIZE_LEVELS=["normal","large","xlarge"];
const TEXT_SIZE_LABELS={normal:"Texto padrão",large:"Texto grande",xlarge:"Texto muito grande"};
let currentTextSize="large";
try{
 const saved=localStorage.getItem(TEXT_SIZE_KEY);
 if(TEXT_SIZE_LEVELS.includes(saved))currentTextSize=saved;
}catch{}
function exampleForField(fieldLabel,input){
 const label=String(fieldLabel||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();
 const type=(input.type||"text").toLowerCase();
 if(type==="email"||/e-mail|email/.test(label))return "Ex.: nome@exemplo.com";
 if(type==="tel"||/telefone|celular|whatsapp|contato/.test(label))return "Ex.: (84) 99999-9999";
 if(type==="url"||/site|website|link|url/.test(label))return "Ex.: https://exemplo.com";
 if(type==="number"){
  if(/percent|taxa|juros|multa|desconto/.test(label))return "Ex.: 5";
  if(/quantidade|qtd|unidades|parcelas|meses|dias/.test(label))return "Ex.: 2";
  if(/ano/.test(label))return "Ex.: 2026";
  return "Ex.: 150";
 }
 if(/nome da conta|conta/.test(label))return "Ex.: Conta principal";
 if(/empresa|empregador|organizacao|instituicao/.test(label))return "Ex.: Mercado Central";
 if(/cargo|funcao|profissao|ocupacao/.test(label))return "Ex.: Operador de caixa";
 if(/nome/.test(label))return "Ex.: Maria Silva";
 if(/descricao|detalhes|historico/.test(label))return "Ex.: Compra de supermercado";
 if(/observacao|anotacao|nota|comentario/.test(label))return "Ex.: Pagamento previsto para dia 10";
 if(/categoria/.test(label))return "Ex.: Alimentação";
 if(/produto|item|bem|servico/.test(label))return "Ex.: Cadeira de escritório";
 if(/fornecedor|loja|estabelecimento/.test(label))return "Ex.: Papelaria Central";
 if(/marca/.test(label))return "Ex.: Samsung";
 if(/modelo/.test(label))return "Ex.: Galaxy A55";
 if(/endereco|logradouro/.test(label))return "Ex.: Rua das Flores, 120";
 if(/cidade/.test(label))return "Ex.: Mossoró";
 if(/cep/.test(label))return "Ex.: 59600-000";
 if(/codigo|identificador|referencia/.test(label))return "Ex.: REF-001";
 if(/valor|preco|custo|salario|renda|receita|despesa|limite|saldo|montante|orcamento/.test(label))return "Ex.: 150,00";
 if(/titulo/.test(label))return "Ex.: Reserva de emergência";
 if(/apelido/.test(label))return "Ex.: Minha reserva";
 if(/banco|instituicao financeira/.test(label))return "Ex.: Banco do Brasil";
 if(/chave/.test(label))return "Ex.: email@exemplo.com";
 if(/responsavel/.test(label))return "Ex.: Maria Silva";
 if(/motivo|finalidade|objetivo/.test(label))return "Ex.: Organizar despesas mensais";
 if(/referencia|mes de referencia|competencia/.test(label))return "Ex.: Dezembro de 2026";
 if(type==="search")return "Pesquisar...";
 return "Ex.: informe um exemplo";
}
function applyWritingExamples(root=document){
 const selector='input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]):not([type="date"]):not([type="month"]):not([type="time"]):not([type="color"]),textarea';
 const fields=root.matches?.(selector)?[root]:[];
 fields.push(...(root.querySelectorAll?.(selector)||[]));
 fields.forEach(input=>{
  if(input.hasAttribute("placeholder")||input.dataset.examplePlaceholder==="done")return;
  const labelElement=input.closest("label")||input.closest(".workspace-field")?.querySelector(":scope > label");
  const directText=labelElement?.textContent?.trim()||"";
  const label=directText||input.getAttribute("aria-label")||input.name||input.id||"";
  input.placeholder=exampleForField(label,input);
  input.dataset.examplePlaceholder="done";
 });
}
function observeWritingFields(){
 applyWritingExamples();
 const observer=new MutationObserver(records=>{
  for(const record of records)for(const node of record.addedNodes)if(node.nodeType===Node.ELEMENT_NODE)applyWritingExamples(node);
 });
 observer.observe(document.body,{childList:true,subtree:true});
}
let modalPageSnapshot=null;
function syncModalPageLock(){
 const hasModal=!!document.querySelector(".modal-backdrop");
 const body=document.body,root=document.documentElement;
 if(hasModal&&!modalPageSnapshot){
  const scrollY=window.scrollY||window.pageYOffset||0;
  modalPageSnapshot={
   scrollY,
   body:{position:body.style.position,top:body.style.top,left:body.style.left,right:body.style.right,width:body.style.width,overflow:body.style.overflow,overscrollBehavior:body.style.overscrollBehavior},
   root:{overflow:root.style.overflow,overscrollBehavior:root.style.overscrollBehavior}
  };
  root.style.overflow="hidden";
  root.style.overscrollBehavior="none";
  body.style.position="fixed";
  body.style.top="-"+scrollY+"px";
  body.style.left="0";
  body.style.right="0";
  body.style.width="100%";
  body.style.overflow="hidden";
  body.style.overscrollBehavior="none";
 }else if(!hasModal&&modalPageSnapshot){
  const saved=modalPageSnapshot;
  modalPageSnapshot=null;
  Object.assign(body.style,saved.body);
  Object.assign(root.style,saved.root);
  window.scrollTo(0,saved.scrollY);
 }
}
function observeModalPageLock(){
 const observer=new MutationObserver(()=>syncModalPageLock());
 observer.observe(document.body,{childList:true,subtree:true});
 syncModalPageLock();
}
function applyTextSize(level,persist=true){
 if(!TEXT_SIZE_LEVELS.includes(level))return;
 currentTextSize=level;
 document.documentElement.dataset.textSize=level;
 const label=$("#text-size-current");
 if(label)label.textContent=TEXT_SIZE_LABELS[level];
 const index=TEXT_SIZE_LEVELS.indexOf(level);
 const down=$("#text-size-down"),up=$("#text-size-up");
 if(down){down.disabled=index===0;down.setAttribute("aria-label","Diminuir tamanho do texto. Actual: "+TEXT_SIZE_LABELS[level]);}
 if(up){up.disabled=index===TEXT_SIZE_LEVELS.length-1;up.setAttribute("aria-label","Aumentar tamanho do texto. Actual: "+TEXT_SIZE_LABELS[level]);}
 if(persist){try{localStorage.setItem(TEXT_SIZE_KEY,level);}catch{}}
}
function shiftTextSize(direction){
 const index=TEXT_SIZE_LEVELS.indexOf(currentTextSize);
 const next=Math.max(0,Math.min(TEXT_SIZE_LEVELS.length-1,index+direction));
 applyTextSize(TEXT_SIZE_LEVELS[next]);
}
let noticeTimer=null;
function notify(message,kind="info"){
 let notice=$("#app-notice");
 if(!notice){
  notice=document.createElement("div");
  notice.id="app-notice";
  notice.className="app-toast";
  notice.setAttribute("role","status");
  notice.setAttribute("aria-live","polite");
  notice.setAttribute("aria-atomic","true");
  document.body.append(notice);
 }
 notice.textContent=String(message??"");
 notice.dataset.kind=kind;
 notice.hidden=false;
 notice.classList.remove("is-leaving");
 requestAnimationFrame(()=>notice.classList.add("is-visible"));
 clearTimeout(noticeTimer);
 noticeTimer=setTimeout(()=>{
  notice.classList.remove("is-visible");
  notice.classList.add("is-leaving");
  setTimeout(()=>{notice.hidden=true;notice.classList.remove("is-leaving");},220);
 },4200);
}

const navIcons=["⌂","◈","⇄","＋","▤","⬡","▦","◷","↻","▦","▱","▣","◎","▤","⚙"];
const descriptors={
 "cashflow":{title:"Livro universal",collection:"transactions",kind:"transaction",fields:[["type","Tipo","select",[["expense","Despesa"],["income","Receita"],["transfer","Transferência"]]],["description","Descrição","text"],["categoryId","Categoria","category"],["paymentMethod","Meio de pagamento","select",PAYMENT_METHODS],["amount","Valor (R$)","money"],["date","Data","date"],["accountId","Conta","account"],["destinationAccountId","Conta de destino","account"],["status","Estado","select",[["confirmed","Confirmada"],["pending","Pendente"]]]]},
 "occasional-income":{title:"Entradas avulsas",collection:"incomeOccurrences",kind:"incomeOccurrence",fields:[["sourceId","Fonte de renda","source"],["expectedDate","Data prevista","date"],["amount","Valor (R$)","money"],["notes","Observação","text"]]},
 "income-work":{title:"Fontes de renda",collection:"incomeSources",kind:"incomeSource",fields:[["name","Nome da fonte","text"],["kind","Tipo","select",[["employment","Emprego"],["freelance","Freelance"],["benefit","Benefício"],["other","Outro"]]],["frequency","Frequência","select",[["weekly","Semanal"],["biweekly","Quinzenal"],["monthly","Mensal"],["irregular","Irregular"]]],["expectedAmount","Valor esperado (R$)","money"],["expectedDay","Dia previsto","number"]]},
 "financial-protection":{title:"Planos de protecção",collection:"protectionPlans",kind:"protection",fields:[["name","Nome do plano","text"],["target","Reserva necessária (R$)","money"],["reserveAccountId","Conta de reserva","account"],["monthlyEssential","Despesas essenciais mensais (R$)","money"]]},
 "budget":{title:"Orçamentos",collection:"budgets",kind:"budget",fields:[["name","Nome","text"],["categoryId","Categoria","category"],["limit","Limite (R$)","money"],["month","Mês","month"]]},
 "commitments":{title:"Compromissos",collection:"commitments",kind:"commitment",fields:[["name","Descrição","text"],["amount","Valor (R$)","money"],["dueDate","Vencimento","date"],["categoryId","Categoria","category"],["accountId","Conta associada","account"]]},
 "routines":{title:"Recorrências",collection:"recurrenceRules",kind:"recurrence",fields:[["name","Descrição","text"],["type","Tipo","select",[["expense","Despesa"],["income","Receita"]]],["amount","Valor (R$)","money"],["accountId","Conta","account"],["frequency","Frequência","select",[["weekly","Semanal"],["biweekly","Quinzenal"],["monthly","Mensal"],["quarterly","Trimestral"],["annual","Anual"]]],["startDate","Início","date"]]},
 "shopping":{title:"Listas de compras",collection:"shoppingLists",kind:"shopping",fields:[["name","Nome da lista","text"],["itemName","Primeiro produto","text"],["quantity","Quantidade","number"],["unitPrice","Preço unitário (R$)","money"]]},
 "vault":{title:"Contas e reservas",collection:"accounts",kind:"account",fields:[["name","Nome da conta","text"],["type","Tipo","select",[["bank","Bancária"],["cash","Dinheiro"],["savings","Poupança"],["reserve","Reserva"],["other","Outra"]]],["balance","Saldo inicial (R$)","money"]]},
 "goals-projects":{title:"Metas",collection:"goals",kind:"goal",fields:[["name","Nome da meta","text"],["target","Valor-alvo (R$)","money"],["reserveAccountId","Conta de reserva","account"],["deadline","Prazo","date"]]},
 "credit-assets":{title:"Cartões",collection:"creditCards",kind:"card",fields:[["name","Nome do cartão","text"],["issuer","Banco/emissor","text"],["limit","Limite total (R$)","money"],["purpose","Finalidade","select",[["general","Uso geral"],["online","Online"],["in-person","Presencial"],["reserve","Reserva"]]],["isPrimary","Cartão principal","select",[["false","Não"],["true","Sim"]]],["closingDay","Dia de fechamento","number"],["dueDay","Dia de vencimento","number"],["revolvingMonthlyPercent","Juros rotativos ao mês (%)","number"],["lateFee","Multa por atraso (R$)","money"]]},
 "asset":{title:"Activo",collection:"assets",kind:"asset",fields:[["name","Nome do activo","text"],["kind","Tipo","select",[["property","Imóvel"],["vehicle","Veículo"],["equipment","Equipamento"],["other","Outro"]]],["acquiredAt","Data de aquisição","date"],["acquisitionValue","Valor de aquisição (R$)","money"],["currentValue","Valor actual (R$)","money"],["accountId","Conta usada na aquisição","account"]]},
 "project":{title:"Projecto",collection:"projects",kind:"project",fields:[["name","Nome do projecto","text"],["budget","Orçamento (R$)","money"],["startDate","Início","date"],["targetDate","Prazo","date"]]},
};
const titles=Object.fromEntries(MODULES.map(m=>[m.id,m.label]));
let lastPersistedSnapshot=JSON.stringify(state);
function save(){
 if(recoveryBlocked)throw Error("Importe um backup válido antes de voltar a gravar.");
 try{
  saveState(state);
  lastPersistedSnapshot=JSON.stringify(state);
  $("#storage-status").textContent="Salvo neste dispositivo";
  $("#storage-status").removeAttribute("data-error");
 }catch(error){
  if(lastPersistedSnapshot)state=JSON.parse(lastPersistedSnapshot);
  $("#storage-status").textContent="Falha ao salvar";
  $("#storage-status").dataset.error="true";
  throw new Error("Não foi possível guardar os dados neste dispositivo. A última versão salva foi preservada. "+error.message);
 }
}
if(!recoveryBlocked){
 try{
  const rollover=rolloverOverdueUtilityBills(state,new Date().toISOString().slice(0,10));
  if(rollover.auditLog.length>state.auditLog.length){state=rollover;delete state.result;saveState(state);lastPersistedSnapshot=JSON.stringify(state);}
 }catch(error){console.warn("Não foi possível transportar automaticamente as contas vencidas:",error);}
}
function panel(title,body,action=""){return '<section class="panel"><div class="panel-head"><h2>'+title+'</h2>'+action+'</div>'+body+'</section>';}
function rows(items,kind){if(!items?.length)return '<p class="empty-state">Ainda não há registos nesta área.</p>';return items.map(x=>'<div class="data-row"><div><b>'+esc(x.name??x.description??x.id)+'</b><small>'+esc([x.date??x.dueDate??x.expectedDate??x.frequency??x.kind??x.status??null,x.categoryId?TRANSACTION_CATEGORIES.find(([id])=>id===x.categoryId)?.[1]:null,x.paymentMethod?PAYMENT_METHODS.find(([id])=>id===x.paymentMethod)?.[1]:null].filter(Boolean).join(" · ")||"Registo")+'</small></div><strong>'+((x.amountCents??x.targetCents??x.limitCents??x.currentValueCents)!=null?money(x.amountCents??x.targetCents??x.limitCents??x.currentValueCents):"")+'</strong></div>').join("");}
function fieldHtml([key,label,type,opts]){let input="";if(type==="category"){input='<select name="'+key+'"><option value="">Seleccionar categoria</option>'+TRANSACTION_CATEGORIES.map(o=>'<option value="'+o[0]+'">'+o[1]+'</option>').join("")+'</select>';}else if(type==="select"){input='<select name="'+key+'">'+opts.map(o=>'<option value="'+o[0]+'">'+o[1]+'</option>').join("")+'</select>';}else if(type==="account"){input='<select name="'+key+'">'+state.accounts.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join("")+'</select>';}else if(type==="source"){input='<select name="'+key+'">'+state.incomeSources.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join("")+'</select>';}else input='<input name="'+key+'" type="'+(type==="money"?"text":type==="number"?"number":type)+'" '+(type==="money"?'inputmode="decimal" placeholder="0,00"':"")+(key==="revolvingMonthlyPercent"||key==="lateFee"?' value="0"':"")+(key==="issuer"?"":" required")+'>';
return '<label>'+label+input+'</label>';}
function openForm(kind){const d=descriptors[kind];if(!d)return;const form='<div class="modal-backdrop" id="modal"><form class="dialog" id="record-form"><div class="panel-head"><h2>Novo registo</h2><button type="button" class="icon-button" id="close-modal">×</button></div>'+d.fields.map(fieldHtml).join("")+'<p class="form-error" id="form-error"></p><button class="primary-button block">Guardar</button></form></div>';view.insertAdjacentHTML("afterbegin",form);const transactionType=$("#record-form [name=type]");const transactionCategory=$("#record-form [name=categoryId]");const destinationAccount=$("#record-form [name=destinationAccountId]");const paymentMethod=$("#record-form [name=paymentMethod]");if(transactionType&&transactionCategory){const updateCategoryOptions=()=>{const transfer=transactionType.value==="transfer";transactionCategory.closest("label").hidden=transfer;if(paymentMethod?.closest("label"))paymentMethod.closest("label").hidden=transfer;if(transfer&&paymentMethod){paymentMethod.value="";paymentMethod.dispatchEvent(new Event("change",{bubbles:true}));}if(destinationAccount?.closest("label"))destinationAccount.closest("label").hidden=!transfer;const choices=transactionType.value==="income"?INCOME_CATEGORIES:EXPENSE_CATEGORIES;transactionCategory.innerHTML='<option value="">Seleccionar categoria</option>'+choices.map(([id,label])=>'<option value="'+esc(id)+'">'+esc(label)+'</option>').join("");transactionCategory.value="";transactionCategory.dispatchEvent(new Event("change",{bubbles:true}));};transactionType.addEventListener("change",updateCategoryOptions);updateCategoryOptions();}$("#close-modal").onclick=()=>$("#modal").remove();$("#record-form").onsubmit=e=>{e.preventDefault();try{const f=new FormData(e.currentTarget),v=Object.fromEntries(f.entries());const cents=k=>toCents(v[k]??"0");let next=state;
switch(d.kind || kind){
case"transaction":next=addTransaction(state,{type:v.type,status:v.status,description:v.description,categoryId:v.categoryId||null,paymentMethod:v.paymentMethod||null,amountCents:cents("amount"),date:v.date,accountId:v.accountId,destinationAccountId:v.type==="transfer"?v.destinationAccountId:null});break;
case"incomeOccurrence":next=addIncomeForecast(state,{sourceId:v.sourceId,expectedDate:v.expectedDate,amountCents:cents("amount"),notes:v.notes});break;
case"incomeSource":next=addIncomeSource(state,{name:v.name,kind:v.kind,frequency:v.frequency,expectedAmountCents:cents("expectedAmount"),expectedDay:v.expectedDay?Number(v.expectedDay):null});break;
case"protection":next=addProtectionPlan(state,{name:v.name,targetCents:cents("target"),reserveAccountId:v.reserveAccountId,monthlyEssentialCents:cents("monthlyEssential")});break;
case"budget":next=addBudget(state,{name:v.name,categoryId:v.categoryId,limitCents:cents("limit"),month:v.month});break;
case"commitment":next=addCommitment(state,{name:v.name,amountCents:cents("amount"),dueDate:v.dueDate,categoryId:v.categoryId,accountId:v.accountId});break;
case"recurrence":next=addRecurrence(state,{name:v.name,type:v.type,amountCents:cents("amount"),accountId:v.accountId,frequency:v.frequency,startDate:v.startDate});break;
case"shopping":next=addShoppingList(state,{name:v.name,items:v.itemName?[{name:v.itemName,quantity:Number(v.quantity)||1,estimatedUnitCents:cents("unitPrice")}]:[]});break;
case"account":next={...state,accounts:[...state.accounts,createAccount({name:v.name,type:v.type,openingBalanceCents:cents("balance")})]};break;
case"goal":next=addGoal(state,{name:v.name,targetCents:cents("target"),reserveAccountId:v.reserveAccountId,deadline:v.deadline||null});break;
case"card":next=addCreditCard(state,{name:v.name,issuer:v.issuer,purpose:v.purpose,isPrimary:v.isPrimary==="true",limitCents:cents("limit"),closingDay:Number(v.closingDay),dueDay:Number(v.dueDay),revolvingMonthlyPercent:Number(v.revolvingMonthlyPercent||0),lateFeeCents:cents("lateFee")});break;
case"asset":next=acquireAsset(state,{name:v.name,kind:v.kind,acquiredAt:v.acquiredAt,acquisitionValueCents:cents("acquisitionValue"),currentValueCents:cents("currentValue"),accountId:v.accountId});break;
case"project":next=addProject(state,{name:v.name,budgetCents:cents("budget"),startDate:v.startDate,targetDate:v.targetDate||null});break;

}state=next;save();render();}catch(err){$("#form-error").textContent=err.message;}};}
function moduleContent(id){
const bal=calculateBalances(state.accounts,state.transactions);const total=Object.values(bal).reduce((a,b)=>a+b,0);
if(id==="overview"){const t=summarize(state.transactions,month);const snapshot=buildFinancialSnapshot(state,{asOf:new Date().toISOString().slice(0,10),month});return '<div class="metrics">'+metric("SALDO LÍQUIDO",money(total),"Contas e passivos registados")+metric("ENTRADAS",money(t.income),"Confirmadas no mês")+metric("SAÍDAS",money(t.expense),"Confirmadas no mês")+metric("RESULTADO",money(t.net),"Sem transferências internas")+'</div>'+panel("Contas",rows(state.accounts.map(a=>({...a,amountCents:bal[a.id]??0}))) ,'<button class="primary-button" data-add="vault">Nova conta</button>')+panel("Compromissos em aberto",rows(state.commitments.filter(c=>c.status!=="paid")));}
if(id==="intelligence"){const d=diagnoseState(state);return '<div class="metrics">'+metric("MOVIMENTAÇÕES",state.transactions.length,"Livro universal")+metric("COMPROMISSOS",state.commitments.filter(x=>x.status!=="paid").length,"Em aberto")+metric("METAS",state.goals.length,"Objectivos registados")+metric("ALERTAS",d.issues.length,"Diagnóstico actual")+'</div>'+panel("Diagnóstico de integridade",d.issues.length?d.issues.map(x=>'<div class="data-row"><b>'+esc(x.severity)+'</b><span>'+esc(x.message)+'</span></div>').join(""):'<p class="success-text">Nenhuma inconsistência estrutural detectada.</p>');}

if(id==="commitments"){return panel("Compromissos",state.commitments.map(c=>'<div class="data-row"><div><b>'+esc(c.name)+'</b><small>'+esc(c.dueDate)+' · '+money(c.amountCents)+'</small></div>'+(c.status==="paid"?"<span>Pago</span>":'<button class="secondary-button" data-quick="commitment" data-id="'+esc(c.id)+'">Registar pagamento</button>')+'</div>').join("")||'<p class="empty-state">Nenhum compromisso.</p>','<button class="primary-button" data-add="commitments">Novo compromisso</button>');}
if(id==="occasional-income"){return panel("Entradas previstas",state.incomeOccurrences.map(x=>'<div class="data-row"><div><b>'+esc(x.notes||"Entrada prevista")+'</b><small>'+esc(x.expectedDate)+' · '+money(x.amountCents)+'</small></div>'+(x.status==="received"?"<span>Recebida</span>":'<button class="secondary-button" data-quick="income" data-id="'+esc(x.id)+'">Confirmar recebimento</button>')+'</div>').join("")||'<p class="empty-state">Nenhuma previsão.</p>','<button class="primary-button" data-add="occasional-income">Nova previsão</button>');}
if(id==="routines"){return panel("Regras recorrentes",state.recurrenceRules.map(x=>'<div class="data-row"><div><b>'+esc(x.name)+'</b><small>'+esc(x.frequency)+' · '+money(x.amountCents)+'</small></div><button class="secondary-button" data-quick="recurrence" data-id="'+esc(x.id)+'">Gerar ocorrência</button></div>').join("")||'<p class="empty-state">Nenhuma recorrência.</p>','<button class="primary-button" data-add="routines">Nova recorrência</button>');}
if(id==="shopping"){return panel("Listas de compras",state.shoppingLists.map(l=>'<div class="panel nested"><h3>'+esc(l.name)+'</h3>'+(l.items??[]).map(i=>'<div class="data-row"><span>'+esc(i.name)+' × '+i.quantity+'</span>'+(i.purchased?"<span>Comprado</span>":'<button class="secondary-button" data-quick="shopping" data-id="'+esc(l.id)+'|'+esc(i.id)+'">Registar compra</button>')+'</div>').join("")+'</div>').join("")||'<p class="empty-state">Nenhuma lista.</p>','<button class="primary-button" data-add="shopping">Nova lista</button>');}

if(id==="calendar"){const events=[...state.commitments.filter(x=>x.status!=="paid").map(x=>({date:x.dueDate,name:x.name,amountCents:x.amountCents})),...state.incomeOccurrences.filter(x=>x.status!=="received").map(x=>({date:x.expectedDate,name:"Entrada prevista",amountCents:x.amountCents}))].sort((a,b)=>a.date.localeCompare(b.date));return panel("Agenda financeira",rows(events));}
if(id==="credit-assets"){const activeCards=state.creditCards.filter(card=>card.active!==false);const activeLimit=activeCards.reduce((sum,card)=>sum+card.limitCents,0);const activeAvailable=activeCards.reduce((sum,card)=>sum+cardAvailableLimit(card,state.transactions),0);const cardMetrics='<div class="metrics">'+metric("CARTÕES CADASTRADOS",state.creditCards.length,"Inclui cartões arquivados")+metric("LIMITE ACTIVO TOTAL",money(activeLimit),"Cartões activos")+metric("CRÉDITO DISPONÍVEL ESTIMADO",money(activeAvailable),"Estimativa do livro local")+metric("LIMITE COMPROMETIDO",money(Math.max(0,activeLimit-activeAvailable)),"Compras e parcelas reservadas")+'</div>';const cards=state.creditCards.map(c=>{const statement=cardStatement(c,state.transactions,month);const available=cardAvailableLimit(c,state.transactions);return '<article class="data-row"><div><b>'+esc(c.name)+(c.isPrimary?' · Principal':'')+'</b><small>'+esc(c.issuer||"Emissor não informado")+' · '+({general:"Uso geral",online:"Online","in-person":"Presencial",reserve:"Reserva"}[c.purpose||"general"])+' · Fecha dia '+c.closingDay+' · Vence dia '+c.dueDay+' · '+(c.active===false?'Arquivado':'Activo')+'</small><small>Limite '+money(c.limitCents)+' · Disponível '+money(available)+' · Utilizado '+money(Math.max(0,c.limitCents-available))+'</small><small>Factura de '+esc(month)+': compras '+money(statement.purchasesCents)+' · pagamentos '+money(statement.paymentsCents)+' · saldo total em aberto '+money(statement.outstandingCents)+'</small></div><span>'+(c.active===false?'<button class="secondary-button" data-toggle-card="'+esc(c.id)+'" data-active="true">Reactivar</button>':'<button class="secondary-button" data-quick="card-purchase" data-id="'+esc(c.id)+'">Lançar compra</button> <button class="secondary-button" data-installment-card="'+esc(c.id)+'">Parcelar</button><button class="secondary-button" data-toggle-card="'+esc(c.id)+'" data-active="false">Arquivar</button>')+' <button class="secondary-button" data-quick="card-payment" data-id="'+esc(c.id)+'">Pagar factura</button></span></article>';}).join("");return cardMetrics+panel("Cartões de crédito",cards||'<p class="empty-state">Nenhum cartão cadastrado.</p>','<button class="primary-button" data-add="credit-assets">Novo cartão</button>')+panel("Património",state.assets.map(a=>'<div class="data-row"><div><b>'+esc(a.name)+'</b><small>Valor actual: '+money(a.currentValueCents)+'</small></div><button class="secondary-button" data-revalue-asset="'+esc(a.id)+'">Reavaliar</button></div>').join("")||'<p class="empty-state">Nenhum activo.</p>','<button class="secondary-button" data-add-asset="1">Adicionar activo</button>');}
if(id==="goals-projects"){return panel("Metas",state.goals.map(g=>'<div class="data-row"><div><b>'+esc(g.name)+'</b><small>Alvo: '+money(g.targetCents)+'</small></div><button class="secondary-button" data-quick="goal" data-id="'+esc(g.id)+'">Aportar</button></div>').join("")||'<p class="empty-state">Nenhuma meta.</p>','<button class="primary-button" data-add="goals-projects">Nova meta</button>')+panel("Projectos",state.projects.map(p=>{const usage=projectUsage(p,state.transactions);return '<div class="data-row"><div><b>'+esc(p.name)+'</b><small>Consumido: '+money(usage.spentCents)+' · Disponível: '+money(usage.remainingCents)+'</small></div><button class="secondary-button" data-project-expense="'+esc(p.id)+'">Lançar despesa</button></div>';}).join("")||'<p class="empty-state">Nenhum projecto.</p>','<button class="secondary-button" data-add-project="1">Novo projecto</button>');}
if(id==="administration"){return panel("Cópia de segurança",'<p class="muted">Exporte o estado completo ou importe um backup JSON validado. A importação preserva uma cópia do estado actual.</p><div class="action-row"><button class="primary-button" id="export">Exportar JSON</button><label class="file-button">Importar JSON<input id="import-file" type="file" accept="application/json,.json"></label></div>')+panel("Integridade",'<p>Diagnóstico executado localmente. Dados inválidos não são corrigidos silenciosamente.</p><pre class="diagnostic">'+esc(JSON.stringify(diagnoseState(state),null,2))+'</pre>');}
const d=descriptors[id];if(!d)return panel(titles[id],"Área sem registos.");
const data=state[d.collection]??[];const addBtn='<button class="primary-button" data-add="'+id+'">+ Novo registo</button>';
let extra="";if(id==="financial-protection"){const emergencyMonths=Number(state.financialWorkspace?.settings?.emergencyMonths??3);extra=state.protectionPlans.map(p=>{const a=state.accounts.find(x=>x.id===p.reserveAccountId);const amount=a?bal[a.id]??0:0;const suggestedTarget=p.monthlyEssentialCents?p.monthlyEssentialCents*emergencyMonths:p.targetCents;const status=assessProtection({...p,targetCents:suggestedTarget},Math.max(0,amount));return '<div class="data-row"><span>'+esc(p.name)+' · '+status.status+'<small>Meta de '+emergencyMonths+' meses: '+money(suggestedTarget)+'</small></span><b>Falta '+money(status.gapCents)+'</b></div>';}).join("");}
if(id==="vault")return panel("Contas e reservas",rows(state.accounts.map(a=>({...a,amountCents:bal[a.id]??0}))),addBtn);
if(id==="shopping")return panel("Compras e abastecimento",rows(data),addBtn)+ '<p class="muted">As listas guardam itens e valores estimados; a confirmação de compra gera uma despesa no livro.</p>';
return panel(d.title,rows(data),addBtn)+extra;
}
function metric(label,value,note){return '<article class="metric-card"><span>'+label+'</span><strong>'+value+'</strong><small>'+note+'</small></article>';}

function openQuickAction(kind,id){
 const accounts=state.accounts.filter(account=>account.type!=="credit");
 const goal=(kind==="goal"||kind==="goal-withdraw")?state.goals.find(item=>item.id===id):null;
 if((kind==="goal"||kind==="goal-withdraw")&&!goal)throw new Error("Meta não encontrada.");
 const accountChoices=kind==="goal-withdraw"?accounts.filter(account=>account.id!==goal.reserveAccountId):accounts;
 const options=accountChoices.map(account=>'<option value="'+esc(account.id)+'">'+esc(account.name)+'</option>').join("");
 let fields='<label>Data<input name="date" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label>';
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
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="quick-modal"><form class="dialog" id="quick-form" role="dialog" aria-modal="true" aria-labelledby="quick-heading"><div class="panel-head"><h2 id="quick-heading">'+title+'</h2><button type="button" class="icon-button" id="quick-close" aria-label="Fechar operação">×</button></div>'+fields+'<p class="form-error" id="quick-error" role="alert" aria-live="assertive" tabindex="-1"></p><button type="submit" class="primary-button block">Confirmar</button></form></div>');
 const modal=$("#quick-modal"),form=$("#quick-form"),returnFocus=document.activeElement;
 const close=()=>{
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
 requestAnimationFrame(()=>form.querySelector('input:not([type="hidden"]),select,textarea')?.focus({preventScroll:true}));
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
function enhanceDateInputs(root=document){
 root.querySelectorAll('input[type="date"]:not([data-calendar-ready])').forEach(input=>{
  input.dataset.calendarReady="true";
  const wrapper=document.createElement("div");
  wrapper.className="custom-date-field";
  input.parentNode.insertBefore(wrapper,input);
  wrapper.append(input);
  const display=document.createElement("input");
  const wasRequired=input.required;
  display.type="text";display.className="custom-date-display";
  display.id=input.id?input.id+"-display":"custom-date-display-"+Math.random().toString(36).slice(2);
  display.placeholder="Selecionar data";display.setAttribute("aria-label","Data seleccionada");
  const dateLabel=input.id?document.querySelector('label[for="'+CSS.escape(input.id)+'"]'):input.closest("label");
  if(dateLabel){
   if(!dateLabel.id)dateLabel.id=display.id+"-label";
   dateLabel.htmlFor=display.id;
   display.setAttribute("aria-labelledby",dateLabel.id);
  }
  display.required=wasRequired;display.autocomplete="off";
  const trigger=document.createElement("button");
  trigger.type="button";trigger.className="custom-date-trigger";trigger.setAttribute("aria-label","Abrir calendário");trigger.innerHTML='<span aria-hidden="true">▦</span>';
  const popup=document.createElement("div");popup.className="custom-calendar";popup.hidden=true;
  const sync=()=>{display.value=input.value?new Date(input.value+"T12:00:00").toLocaleDateString("pt-BR"):"";display.setCustomValidity(wasRequired&&!input.value?"Seleccione uma data.":"");};
  input.type="hidden";input.required=false;input.tabIndex=-1;input.setAttribute("aria-hidden","true");
  wrapper.append(display,trigger,popup);sync();
  let shown=new Date(input.value?input.value+"T12:00:00":Date.now());shown.setDate(1);
  const paint=()=>{
   const year=shown.getFullYear(),month=shown.getMonth();
   const first=new Date(year,month,1),offset=(first.getDay()+6)%7,days=new Date(year,month+1,0).getDate();
   const today=new Date();const selected=input.value;
   const cells=Array.from({length:offset},()=>'<span class="calendar-blank"></span>');
   for(let day=1;day<=days;day++){
    const key=year+"-"+String(month+1).padStart(2,"0")+"-"+String(day).padStart(2,"0");
    const cls=[key===selected?"is-selected":"",year===today.getFullYear()&&month===today.getMonth()&&day===today.getDate()?"is-today":""].filter(Boolean).join(" ");
    cells.push('<button type="button" class="calendar-day '+cls+'" data-date="'+key+'">'+day+'</button>');
   }
   popup.innerHTML='<div class="calendar-head"><button type="button" data-calendar-step="-1" aria-label="Mês anterior">‹</button><strong>'+shown.toLocaleDateString("pt-BR",{month:"long",year:"numeric"})+'</strong><button type="button" data-calendar-step="1" aria-label="Próximo mês">›</button></div><div class="calendar-weekdays"><span>SEG</span><span>TER</span><span>QUA</span><span>QUI</span><span>SEX</span><span>SÁB</span><span>DOM</span></div><div class="calendar-days">'+cells.join("")+'</div><div class="calendar-foot"><button type="button" data-calendar-today>Hoje</button><button type="button" data-calendar-clear>Limpar</button></div>';
  };
  const open=()=>{shown=new Date(input.value?input.value+"T12:00:00":Date.now());shown.setDate(1);paint();popup.hidden=false;trigger.setAttribute("aria-expanded","true");};
  trigger.addEventListener("click",()=>popup.hidden?open():(popup.hidden=true,trigger.setAttribute("aria-expanded","false")));
  display.addEventListener("click",open);
  popup.addEventListener("click",event=>{
   const step=event.target.closest("[data-calendar-step]");
   if(step){shown.setMonth(shown.getMonth()+Number(step.dataset.calendarStep));paint();return;}
   const day=event.target.closest("[data-date]");
   if(day){input.value=day.dataset.date;sync();input.dispatchEvent(new Event("input",{bubbles:true}));input.dispatchEvent(new Event("change",{bubbles:true}));popup.hidden=true;trigger.setAttribute("aria-expanded","false");return;}
   if(event.target.closest("[data-calendar-today]")){const d=new Date();input.value=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");sync();input.dispatchEvent(new Event("change",{bubbles:true}));popup.hidden=true;trigger.setAttribute("aria-expanded","false");return;}
   if(event.target.closest("[data-calendar-clear]")){input.value="";sync();input.dispatchEvent(new Event("change",{bubbles:true}));popup.hidden=true;trigger.setAttribute("aria-expanded","false");}
  });
  input.addEventListener("change",sync);
  const form=input.closest("form");
  display.addEventListener("change",()=>{const match=display.value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(match){const day=Number(match[1]),month=Number(match[2]),year=Number(match[3]);const candidate=new Date(year,month-1,day);if(candidate.getFullYear()===year&&candidate.getMonth()===month-1&&candidate.getDate()===day){input.value=year+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");sync();return;}}if(display.value.trim()){display.setCustomValidity("Use o formato DD/MM/AAAA ou escolha uma data no calendário.");}});
  if(form)form.addEventListener("submit",event=>{sync();if(wasRequired&&!input.value){event.preventDefault();display.focus();display.reportValidity();}},true);
 });
}


function enhanceSelectInputs(root=document){
 root.querySelectorAll('select:not([data-select-ready])').forEach(select=>{
  select.dataset.selectReady="true";
  const wrapper=document.createElement("div");wrapper.className="custom-select-field";
  select.parentNode.insertBefore(wrapper,select);wrapper.append(select);
  const trigger=document.createElement("button");trigger.type="button";trigger.className="custom-select-trigger";trigger.setAttribute("aria-haspopup","listbox");trigger.setAttribute("aria-expanded","false");
  const popup=document.createElement("div");popup.className="custom-select-menu";popup.setAttribute("role","listbox");popup.hidden=true;
  if(select.id)trigger.setAttribute("aria-controls",select.id+"-options");
  popup.id=(select.id||("select-"+Math.random().toString(36).slice(2)))+"-options";
  const sync=()=>{const option=select.selectedOptions[0];trigger.innerHTML='<span>'+((option?.textContent||"Seleccionar").trim())+'</span><span class="custom-select-chevron" aria-hidden="true">⌄</span>';popup.querySelectorAll("[role=option]").forEach(item=>{const active=item.dataset.value===select.value;item.classList.toggle("is-selected",active);item.setAttribute("aria-selected",String(active));});};
  const wasRequired=select.required;select.required=false;select.classList.add("native-select-source");
  select.tabIndex=-1;select.setAttribute("aria-hidden","true");select.hidden=true;
  const fieldLabel=select.id
   ? document.querySelector('label[for="'+CSS.escape(select.id)+'"]')
   : select.closest("label");
  if(fieldLabel){
   if(!fieldLabel.id)fieldLabel.id=(select.id||"field-select")+"-label";
   fieldLabel.removeAttribute("for");
   trigger.setAttribute("aria-labelledby",fieldLabel.id);
  }else{
   trigger.setAttribute("aria-label",select.getAttribute("aria-label")||select.name||"Seleccionar opção");
  }
  if(select.id)trigger.id=select.id+"-trigger";
  const error=document.createElement("span");error.className="custom-select-error";error.textContent="Seleccione uma opção.";
  wrapper.append(trigger,popup,error);
  const paint=()=>{popup.innerHTML=[...select.options].map((option,index)=>'<button type="button" role="option" aria-selected="'+(option.selected?"true":"false")+'" class="custom-select-option '+(option.selected?"is-selected":"")+'" data-value="'+esc(option.value)+'" '+(option.disabled?"disabled":"")+'><span>'+esc(option.textContent.trim())+'</span>'+(option.selected?'<span class="custom-option-check" aria-hidden="true">✓</span>':"")+'</button>').join("");};
  const open=()=>{paint();popup.hidden=false;trigger.setAttribute("aria-expanded","true");};
  const close=()=>{popup.hidden=true;trigger.setAttribute("aria-expanded","false");};
  trigger.addEventListener("click",()=>popup.hidden?open():close());
  popup.addEventListener("click",event=>{const option=event.target.closest("[data-value]");if(!option)return;select.value=option.dataset.value;wrapper.classList.remove("is-invalid");select.dispatchEvent(new Event("input",{bubbles:true}));select.dispatchEvent(new Event("change",{bubbles:true}));sync();close();trigger.focus();});
  trigger.addEventListener("keydown",event=>{if(event.key==="Escape"){close();return;}if(event.key==="ArrowDown"||event.key==="Enter"||event.key===" "){event.preventDefault();if(popup.hidden)open();popup.querySelector('[role="option"]:not(:disabled)')?.focus();}});
  popup.addEventListener("keydown",event=>{const items=[...popup.querySelectorAll('[role="option"]:not(:disabled)')],index=items.indexOf(document.activeElement);if(event.key==="Escape"){close();trigger.focus();}else if(event.key==="ArrowDown"){event.preventDefault();items[Math.min(items.length-1,index+1)]?.focus();}else if(event.key==="ArrowUp"){event.preventDefault();(items[Math.max(0,index-1)]||trigger).focus();}else if(event.key==="Enter"||event.key===" "){event.preventDefault();document.activeElement?.click();}});
  select.addEventListener("change",()=>{sync();if(select.value)wrapper.classList.remove("is-invalid");if(!popup.hidden)paint();});
  const form=select.closest("form");if(form&&wasRequired)form.addEventListener("submit",event=>{if(!select.value){event.preventDefault();wrapper.classList.add("is-invalid");trigger.focus();}},true);
  document.addEventListener("click",event=>{if(!wrapper.contains(event.target))close();});
  sync();
 });
}

function enhanceMonthInputs(root=document){
 root.querySelectorAll('input[type="month"]:not([data-month-ready])').forEach(input=>{
  input.dataset.monthReady="true";
  const wrapper=document.createElement("div");wrapper.className="custom-month-field";
  input.parentNode.insertBefore(wrapper,input);wrapper.append(input);
  const display=document.createElement("button");display.type="button";display.className="custom-month-display";
  display.setAttribute("aria-label","Escolher mês de referência");
  const popup=document.createElement("div");popup.className="custom-calendar custom-month-calendar";popup.hidden=true;
  input.type="hidden";input.tabIndex=-1;input.setAttribute("aria-hidden","true");
  wrapper.append(display,popup);
  let year=Number((input.value||new Date().toISOString().slice(0,7)).slice(0,4));
  const names=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  const sync=()=>{const parts=input.value.split("-");display.textContent=parts.length===2?names[Number(parts[1])-1]+" de "+parts[0]:"Escolher período";};
  const paint=()=>{const selected=input.value;popup.innerHTML='<div class="calendar-head"><button type="button" data-year="-1" aria-label="Ano anterior">‹</button><strong>'+year+'</strong><button type="button" data-year="1" aria-label="Próximo ano">›</button></div><div class="month-grid">'+names.map((name,index)=>{const value=year+"-"+String(index+1).padStart(2,"0");return '<button type="button" class="calendar-month '+(value===selected?"is-selected":"")+'" data-month="'+value+'">'+name.slice(0,3)+'</button>';}).join("")+'</div><div class="calendar-foot"><button type="button" data-current-month>Mês actual</button></div>';};
  display.addEventListener("click",()=>{year=Number((input.value||new Date().toISOString().slice(0,7)).slice(0,4));paint();popup.hidden=!popup.hidden;});
  popup.addEventListener("click",event=>{const step=event.target.closest("[data-year]");if(step){year+=Number(step.dataset.year);paint();return;}const month=event.target.closest("[data-month]");if(month){input.value=month.dataset.month;sync();input.dispatchEvent(new Event("change",{bubbles:true}));popup.hidden=true;return;}if(event.target.closest("[data-current-month]")){input.value=new Date().toISOString().slice(0,7);sync();input.dispatchEvent(new Event("change",{bubbles:true}));popup.hidden=true;}});
  sync();
 });
}

const dateObserver=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1){if(node.matches?.("select"))enhanceSelectInputs(node.parentNode);if(node.matches?.('input[type="date"]'))enhanceDateInputs(node.parentNode);if(node.matches?.('input[type="month"]'))enhanceMonthInputs(node.parentNode);enhanceSelectInputs(node);enhanceDateInputs(node);enhanceMonthInputs(node);}})));
dateObserver.observe(document.body,{childList:true,subtree:true});
enhanceSelectInputs(document);
enhanceDateInputs(document);
enhanceMonthInputs(document);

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
function readStoredArray(key){try{const value=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(value)?value:[];}catch{return [];}}
function readModuleUsage(){try{const value=JSON.parse(localStorage.getItem(MODULE_USAGE_KEY)||"{}");return value&&typeof value==="object"?value:{};}catch{return {};}}
function registerModuleVisit(id){
 try{
  const usage=readModuleUsage();usage[id]=Math.min(1000000,Number(usage[id]||0)+1);localStorage.setItem(MODULE_USAGE_KEY,JSON.stringify(usage));
  const recent=readStoredArray(MODULE_RECENT_KEY).filter(item=>item.id!==id);
  recent.unshift({id,visitedAt:new Date().toISOString()});localStorage.setItem(MODULE_RECENT_KEY,JSON.stringify(recent.slice(0,8)));
 }catch{}
}
function rememberTutorial(tutorial){
 try{
  const recent=readStoredArray(TUTORIAL_RECENT_KEY).filter(item=>!(item.kind===tutorial.kind&&item.id===tutorial.id));
  recent.unshift({kind:tutorial.kind,id:tutorial.id,title:tutorial.title,moduleId:tutorial.moduleId,visitedAt:new Date().toISOString()});
  localStorage.setItem(TUTORIAL_RECENT_KEY,JSON.stringify(recent.slice(0,8)));
 }catch{}
}
function moduleById(id){return MODULES.find(module=>module.id===id);}
function moduleGroupName(id){
 return MODULE_GROUPS.find(group=>group.ids.includes(id))?.title||"Módulo";
}
function renderCompactModuleCard(module){
 const index=MODULES.findIndex(item=>item.id===module.id);
 const usage=readModuleUsage();
 const visits=Number(usage[module.id]||0);
 return '<button type="button" class="command-module-card command-module-card-compact" data-module="'+esc(module.id)+'" aria-label="'+esc(module.label+" · "+moduleGroupName(module.id))+'">'+
  '<span class="command-module-icon">'+navIcons[index]+'</span><span class="command-module-copy"><strong>'+esc(module.label)+'</strong><small>'+esc(moduleGroupName(module.id))+'</small></span>'+
  (visits>=3?'<span class="command-module-frequent" title="'+visits+' utilizações">★</span>':'')+'<span class="command-module-arrow" aria-hidden="true">↗</span></button>';
}
function renderModuleCard(module){return renderCompactModuleCard(module);}
function renderRecentActivity(item){
 if(item.type==="module"){
  const module=moduleById(item.id);if(!module)return "";
  const index=MODULES.findIndex(entry=>entry.id===module.id);
  return '<button type="button" class="command-recent-item" data-module="'+esc(module.id)+'" aria-label="Abrir módulo recente: '+esc(module.label)+'"><span aria-hidden="true">'+navIcons[index]+'</span><strong>'+esc(module.label)+'</strong><small>Módulo</small></button>';
 }
 const tutorial=getTutorial(item.kind,item.id);if(!tutorial)return "";
 const title=item.title||tutorial.title;
 const moduleLabel=moduleById(item.moduleId||tutorial.moduleId)?.label||"Tutorial";
 return '<button type="button" class="command-recent-item command-recent-tutorial-item" data-tutorial-kind="'+esc(item.kind)+'" data-tutorial-id="'+esc(item.id)+'" aria-label="Retomar tutorial: '+esc(title)+'"><span aria-hidden="true">✧</span><strong>'+esc(title)+'</strong><small>'+esc(moduleLabel)+'</small></button>';
}
function renderRecentActivities(){
 const modules=readStoredArray(MODULE_RECENT_KEY).map(item=>({type:"module",id:item.id,visitedAt:item.visitedAt}));
 const tutorials=readStoredArray(TUTORIAL_RECENT_KEY).map(item=>({type:"tutorial",kind:item.kind,id:item.id,title:item.title,moduleId:item.moduleId,visitedAt:item.visitedAt}));
 const recent=[...modules,...tutorials].sort((a,b)=>(Date.parse(b.visitedAt||"")||0)-(Date.parse(a.visitedAt||"")||0)).slice(0,6);
 const cards=recent.map(renderRecentActivity).join("");
 return '<section class="command-recent-strip" aria-label="Seis acessos recentes"><div class="command-section-title"><span>ACESSOS RECENTES</span><small>Últimos 6</small></div>'+
  (cards?'<div class="command-recent-grid">'+cards+'</div>':'<p class="command-empty">Os módulos e tutoriais utilizados aparecerão aqui.</p>')+'</section>';
}
function renderModulesView(){
 const usage=readModuleUsage();
 const modules=MODULE_GROUPS.flatMap(group=>group.ids.map(moduleById).filter(Boolean)
  .sort((a,b)=>Number(usage[b.id]||0)-Number(usage[a.id]||0)||MODULES.indexOf(a)-MODULES.indexOf(b)));
 return '<section class="command-menu-home"><div class="command-menu-index-label"><div class="command-menu-counts"><span>15 MÓDULOS</span><span>5 CATEGORIAS</span></div><button type="button" class="command-learning-link" data-command-open-learning><span aria-hidden="true">✧</span> Tutoriais <b aria-hidden="true">↗</b></button></div>'+
  '<div class="command-module-grid command-module-grid-compact">'+modules.map(renderCompactModuleCard).join("")+'</div>'+
  renderRecentActivities()+'</section>';
}
function tutorialCard(kind,item){
 const module=moduleById(item.moduleId);
 const tag=kind==="module"?"GUIA DE MÓDULO":kind==="topic"?"TUTORIAL PRÁTICO":"GUIA DE ÁREA";
 const panels=kind==="module"?(item.panels??[]):[item.panel].filter(Boolean);
 const steps=2+panels.reduce((sum,panel)=>sum+1+(panel.fields?.length||0),0);
 return '<button type="button" class="command-tutorial-card" data-tutorial-kind="'+kind+'" data-tutorial-id="'+esc(item.id)+'" data-searchable="'+esc((item.title+" "+item.summary+" "+(module?.label||"")).toLocaleLowerCase("pt-BR"))+'">'+
  '<span class="command-tutorial-card-top"><span class="command-tutorial-symbol">'+(kind==="module"?"▦":kind==="topic"?"✧":"⌁")+'</span><span class="command-tutorial-tag">'+tag+'</span><span class="command-tutorial-arrow">↗</span></span>'+
  '<strong>'+esc(item.title)+'</strong><small>'+esc(item.summary||"Percurso guiado para compreender esta parte do sistema.")+'</small>'+
  '<span class="command-tutorial-meta"><span>'+esc(module?.label||"SPANTIAL")+'</span><span>'+steps+' etapas</span></span></button>';
}
function renderTutorialCatalog(){
 let items=[];
 if(tutorialFilter==="tracks")items=learningCatalog.moduleGuides.map(item=>tutorialCard("module",item));
 else if(tutorialFilter==="topics")items=learningCatalog.topicGuides.map(item=>tutorialCard("topic",item));
 else if(tutorialFilter==="areas")items=learningCatalog.areaGuides.map(item=>tutorialCard("area",item));
 else items=[
  ...learningCatalog.moduleGuides.map(item=>tutorialCard("module",item)),
  ...learningCatalog.topicGuides.map(item=>tutorialCard("topic",item)),
  ...learningCatalog.areaGuides.map(item=>tutorialCard("area",item))
 ];
 const count=tutorialFilter==="tracks"?learningCatalog.moduleGuides.length:tutorialFilter==="topics"?learningCatalog.topicGuides.length:tutorialFilter==="areas"?learningCatalog.areaGuides.length:learningCatalog.moduleGuides.length+learningCatalog.topicGuides.length+learningCatalog.areaGuides.length;
 return '<section class="command-tutorial-hero"><div><p class="command-kicker">APRENDER FAZENDO</p><h3>Não fique só a ler instruções.</h3><p>Veja uma prévia semelhante à área real, percorra os campos e entenda o que preencher. Os exemplos são fictícios e nunca são guardados.</p></div></section>'+
  '<div class="command-tutorial-toolbar"><div class="command-tutorial-filters">'+
   '<button type="button" data-tutorial-filter="tracks" class="'+(tutorialFilter==="tracks"?"is-active":"")+'">Por módulo</button>'+
   '<button type="button" data-tutorial-filter="topics" class="'+(tutorialFilter==="topics"?"is-active":"")+'">Situações práticas</button>'+
   '<button type="button" data-tutorial-filter="areas" class="'+(tutorialFilter==="areas"?"is-active":"")+'">Todas as áreas</button>'+
   '<button type="button" data-tutorial-filter="all" class="'+(tutorialFilter==="all"?"is-active":"")+'">Tudo</button>'+
  '</div><label class="command-tutorial-search"><span>⌕</span><input id="command-tutorial-search" type="search" placeholder="Pesquisar por módulo, tarefa ou área…"></label></div>'+
  '<div class="command-results-caption"><span>'+count+' percursos disponíveis</span><span>PASSO A PASSO · DEMONSTRAÇÃO VISUAL</span></div>'+
  '<div class="command-tutorial-grid" id="command-tutorial-grid">'+items.join("")+'</div>'+
  '<p class="command-tutorial-note" id="command-tutorial-empty" hidden>Nenhum tutorial corresponde à pesquisa. Experimente outro termo.</p>';
}
function getTutorial(kind,id){
 if(kind==="module")return learningCatalog.moduleGuides.find(item=>item.id===id);
 if(kind==="topic")return learningCatalog.topicGuides.find(item=>item.id===id);
 return learningCatalog.areaGuides.find(item=>item.id===id);
}
function createTutorial(kind,id){
 const item=getTutorial(kind,id);if(!item)return null;
 const module=moduleById(item.moduleId);
 const panels=kind==="module"?(item.panels??[]):kind==="area"?[item.panel].filter(Boolean):[item.panel].filter(Boolean);
 return {
  kind,id:item.id,title:item.title,summary:item.summary||item.method||"",
  body:kind==="module"?item.method:kind==="topic"?item.body:(item.panel?.description||item.summary),
  moduleId:item.moduleId,moduleLabel:module?.label||"SPANTIAL",
  panels,panel:panels[0]??null,steps:null,index:0
 };
}
function startTutorial(kind,id){
 const tutorial=createTutorial(kind,id);if(!tutorial)return;
 rememberTutorial(tutorial);
 commandTutorial=tutorial;
 learningOpen=true;
 closeCommandCenter(false);
 render();
 $("#main-content").focus({preventScroll:true});
}
function tutorialSteps(tutorial){
 const panels=tutorial.panels??(tutorial.panel?[tutorial.panel]:[]);
 const steps=[{type:"intro",title:"Entenda o objectivo",body:tutorial.body||tutorial.summary,panel:panels[0]??null}];
 panels.forEach((panel,panelIndex)=>{
  steps.push({type:"panel",title:"Conheça: "+panel.title,body:(panel.description||"Esta secção organiza os registos desta área.")+" Use «Adicionar» para criar um registo, «Editar» para corrigir um existente e «Excluir» apenas depois de conferir que ele não é mais necessário. Seleccione as opções predefinidas sempre que estiverem disponíveis.",panel,panelIndex});
  (panel.fields??[]).forEach((field,index)=>steps.push({
   type:"field",title:field.label,body:fieldGuidance(field),field,index,panel,panelIndex
  }));
 });
 steps.push({type:"finish",title:"Aplique o que aprendeu",body:"Este percurso percorreu todas as secções e todos os campos definidos para esta área. Pode abrir o módulo real, rever cada formulário e preencher apenas o que se aplica à sua situação."});
 return steps;
}
function tutorialSample(field,index){
 const key=(String(field.key||"")+" "+String(field.label||"")).toLocaleLowerCase("pt-BR");
 if(field.type==="money"||/amount|price|cost|balance|limit|target|value|income|expense|valor|preço|custo|renda|salário|saldo|limite|montante|despesa|receita/i.test(key))return "R$ "+(index%2?"1.250,00":"1.850,00");
 if(field.type==="date"||/data|prazo|vencimento/.test(key))return "18/12/2026";
 if(field.type==="month"||/mês/.test(key))return "Dezembro de 2026";
 if(field.type==="time"||/hora/.test(key))return index%2?"18:00":"08:00";
 if(field.type==="number"||/quantidade|horas|percentual|percentagem|meses|parcelas|dia/.test(key))return /hora/.test(key)?"30":"12";
 if(field.type==="checkbox")return "Marcado · exemplo";
 if(field.type==="multiselect")return (field.options??[]).slice(0,2).map(option=>option[1]).join(" · ")||"Opções demonstrativas";
 if(field.type==="select"||field.type==="category"||["category","categoryId","categoryName","expenseCategory"].includes(field.key))return field.options?.[0]?.[1]||TRANSACTION_CATEGORIES[0]?.[1]||"Categoria predefinida";
 if(field.type==="textarea")return "Exemplo ilustrativo. Registe aqui o contexto, os detalhes e as observações relevantes.";
 if(/empresa|cliente|origem|fonte/.test(key))return "Organização demonstrativa";
 if(/cargo|função|serviço|profissão/.test(key))return "Assistente administrativo";
 if(/nome|descrição|título|identificação|produto/.test(key))return "Exemplo de "+String(field.label||"registo").toLocaleLowerCase("pt-BR");
 if(/benefício/.test(key))return "Transporte e alimentação (exemplo)";
 return "Texto demonstrativo";
}
function renderTutorialDemo(tutorial,step){
 const panel=step?.panel??tutorial.panel;
 if(!panel)return '<div class="tutorial-demo-empty"><span>✧</span><strong>Visão geral do módulo</strong><p>Este percurso apresenta os princípios, as decisões e a estrutura do módulo.</p></div>';
 const fields=panel.fields??[];
 const focusIndex=step?.type==="field"&&step.panel===panel?step.index:-1;
 return '<div class="tutorial-demo-window"><div class="tutorial-demo-windowbar"><span></span><span></span><span></span><small>SPANTIAL / '+esc(tutorial.moduleLabel)+'</small><b>PRÉVIA FICTÍCIA</b></div>'+
  '<div class="tutorial-demo-content"><div class="tutorial-demo-breadcrumb">ÁREA OPERACIONAL <i>›</i> '+esc(tutorial.moduleLabel)+' <i>›</i> '+esc(panel.group||panel.title)+'</div><div class="tutorial-demo-title"><div><p class="eyebrow">FORMULÁRIO DEMONSTRATIVO</p><h3>'+esc(panel.title)+'</h3><p>'+esc(panel.description)+'</p></div><span class="tutorial-demo-plus">＋</span></div>'+
  '<div class="tutorial-demo-fields">'+fields.map((field,index)=>{
   const sample=field.type==="checkbox"
    ?'<span class="tutorial-demo-check" aria-hidden="true">✓</span><span>Sim · exemplo</span>'
    :'<span>'+esc(tutorialSample(field,index))+'</span><b>'+(field.type==="select"||field.type==="category"||["category","categoryId","categoryName","expenseCategory"].includes(field.key)?"⌄":field.type==="date"||field.type==="month"?"◷":field.type==="time"?"◷":field.type==="money"?"R$":"")+'</b>';
   return '<div class="tutorial-demo-field '+(focusIndex===index?"is-focused":"")+'" data-demo-field="'+index+'"><span class="tutorial-demo-field-label">'+esc(field.label)+(field.required?'<i>Obrigatório</i>':'')+'</span><div class="tutorial-demo-input '+(field.type==="checkbox"?"is-checkbox":"")+'">'+sample+'</div>'+(focusIndex===index?'<small class="tutorial-demo-focus-label">CAMPO EM EXPLICAÇÃO</small>':'')+'</div>';
  }).join("")+'</div>'+
  '<div class="tutorial-demo-bottom"><span>Exemplo ilustrativo · não será guardado</span><span>RASCUNHO DE DEMONSTRAÇÃO</span></div></div></div>';
}
function renderTutorialModulePage(){
 if(commandTutorial){
  return '<section class="tutorial-module-page tutorial-module-player">'+renderTutorialPlayer()+'</section>';
 }
 return '<section class="tutorial-module-page"><header class="tutorial-module-heading"><div><p class="eyebrow">MÓDULO RESERVADO</p><h2>Centro de aprendizagem</h2><p>Escolha o tipo de tutorial, encontre uma área ou procure uma tarefa específica. O conteúdo e as demonstrações ficam nesta página, fora do menu principal.</p></div><button type="button" class="secondary-button" data-learning-action="dashboard">← Voltar ao painel</button></header>'+
  renderTutorialCatalog()+'</section>';
}
function renderTutorialPlayer(){
 const tutorial=commandTutorial;const steps=tutorialSteps(tutorial);const index=Math.max(0,Math.min(tutorial.index,steps.length-1));tutorial.index=index;
 const step=steps[index];const focus=step.type==="field"?step.index:-1;const progress=(index+1)/steps.length*100;
 const coachTitle=step.type==="field"?"O que preencher neste campo":step.type==="finish"?"Aplique o que aprendeu":step.type==="panel"?"Entenda esta secção":"Antes de começar";
 const sideContent=step.type==="field"?
  '<p>'+esc(step.body)+'</p><div class="tutorial-coach-example"><span>EXEMPLO FICTÍCIO</span><strong>'+esc(tutorialSample(step.field,step.index))+'</strong></div><p class="tutorial-coach-tip">O valor acima serve apenas para demonstrar o formato. Substitua-o por informação real quando estiver no módulo.</p>':
  '<p>'+esc(step.body)+'</p>'+(step.type==="finish"?'<ul class="tutorial-finish-list"><li>Todas as secções desta área foram percorridas.</li><li>Revise os campos e seleccione opções predefinidas sempre que existirem.</li><li>Use valores reais ou deixe o campo por preencher.</li></ul>':'<div class="tutorial-coach-tip">'+(step.type==="intro"?"O percurso cobre a área inteira: cada formulário, cada secção e cada campo. Avance para conhecer a estrutura e depois ver a explicação individual.":"Esta é uma secção operacional completa. A seguir, o tutorial explica individualmente cada campo e as opções disponíveis.")+'</div>');
 return '<div class="tutorial-player"><div class="tutorial-player-top"><button type="button" class="tutorial-back-link" data-command-action="tutorial-back">← Voltar aos tutoriais</button><span>'+esc(tutorial.moduleLabel)+' / PERCURSO GUIADO</span></div>'+
  '<div class="tutorial-progress-line"><span style="width:'+progress.toFixed(2)+'%"></span></div>'+
  '<div class="tutorial-player-heading"><div><p class="command-kicker">ETAPA '+String(index+1).padStart(2,"0")+' DE '+String(steps.length).padStart(2,"0")+'</p><h3>'+esc(tutorial.title)+'</h3><p>'+esc(tutorial.summary)+'</p></div><span class="tutorial-step-count">'+Math.round(progress)+'%</span></div>'+
  '<div class="tutorial-player-grid"><section class="tutorial-screen-column"><div class="tutorial-screen-caption"><span><i></i> COMO APARECE NO SISTEMA</span><b>PRÉ-VISUALIZAÇÃO</b></div>'+renderTutorialDemo(tutorial,step)+'</section>'+
  '<aside class="tutorial-coach"><span class="tutorial-coach-index">GUIA '+String(index+1).padStart(2,"0")+'</span><p class="eyebrow">'+esc(coachTitle)+'</p><h4>'+esc(step.title)+'</h4>'+sideContent+
  '<div class="tutorial-coach-controls">'+(index>0?'<button type="button" class="tutorial-prev" data-command-action="tutorial-prev">Anterior</button>':'<span></span>')+
  (index<steps.length-1?'<button type="button" class="tutorial-next" data-command-action="tutorial-next">Continuar <b>→</b></button>':'<button type="button" class="tutorial-next" data-command-action="tutorial-launch">Abrir área real <b>↗</b></button>')+'</div></aside></div>'+
  '<div class="tutorial-disclaimer"><span>ⓘ</span> Os dados apresentados são hipotéticos. Nada será adicionado, editado ou guardado durante este tutorial.</div></div>';
}
function renderCommandCenter(){
 const layer=$("#command-layer");if(!layer)return;
 $("#command-center").setAttribute("aria-hidden","false");
 $("#command-heading").textContent="O que deseja fazer?";
 $("#command-subheading").textContent="Acesse um módulo ou retome uma das suas actividades recentes.";
 $("#command-content").innerHTML=renderModulesView();
}
function lockCommandBackground(){
 if(backgroundLocked)return;
 backgroundLocked=true;
 menuScrollPosition=window.scrollY||document.documentElement.scrollTop||0;
 previousBodyStyle=document.body.getAttribute("style");
 const shell=$(".app-shell");
 if(shell){shell.inert=true;shell.setAttribute("aria-hidden","true");}
 document.documentElement.classList.add("command-scroll-locked");
 document.body.style.position="fixed";
 document.body.style.top="-"+menuScrollPosition+"px";
 document.body.style.left="0";
 document.body.style.right="0";
 document.body.style.width="100%";
 document.body.style.overflow="hidden";
}
function unlockCommandBackground(){
 if(!backgroundLocked)return;
 const restoreY=menuScrollPosition;
 const shell=$(".app-shell");
 if(shell){shell.inert=false;shell.removeAttribute("aria-hidden");}
 document.documentElement.classList.remove("command-scroll-locked");
 if(previousBodyStyle===null)document.body.removeAttribute("style");
 else document.body.setAttribute("style",previousBodyStyle);
 backgroundLocked=false;
 previousBodyStyle=null;
 window.scrollTo(0,restoreY);
}
function openTutorialModule(){
 commandTutorial=null;
 learningOpen=true;
 tutorialFilter="tracks";
 closeCommandCenter(false);
 render();
 $("#main-content").focus({preventScroll:true});
}
function openCommandCenter(){
 if(document.body.classList.contains("command-menu-open"))return;
 commandTutorial=null;
 lockCommandBackground();
 document.body.classList.add("command-menu-open");
 $("#command-layer").setAttribute("aria-hidden","false");
 $("#command-center").setAttribute("aria-hidden","false");
 $("#menu-toggle").setAttribute("aria-expanded","true");
 renderCommandCenter();
 $("#command-close").focus({preventScroll:true});
}
function closeCommandCenter(returnFocus=true){
 if(!document.body.classList.contains("command-menu-open"))return;
 document.body.classList.remove("command-menu-open");
 $("#command-layer").setAttribute("aria-hidden","true");
 $("#command-center").setAttribute("aria-hidden","true");
 $("#menu-toggle").setAttribute("aria-expanded","false");
 unlockCommandBackground();
 if(returnFocus)$("#menu-toggle").focus({preventScroll:true});
}
function launchTutorialModule(){
 if(!commandTutorial)return;
 const tutorial=commandTutorial;const moduleId=tutorial.moduleId;const collection=tutorial.panel?.collection;
 active=moduleId||"overview";learningOpen=false;registerModuleVisit(active);closeCommandCenter(false);commandTutorial=null;render();
 if(collection){
  requestAnimationFrame(()=>{
   const selector="workspace."+collection;
   const card=[...document.querySelectorAll("[data-workspace-collection]")].find(item=>item.getAttribute("data-workspace-collection")===selector);
   if(!card)return;
   card.scrollIntoView({behavior:"smooth",block:"center"});card.classList.add("tutorial-target");
   const add=card.querySelector("[data-workspace-add]");
   if(add){add.focus({preventScroll:true});}
   window.setTimeout(()=>card.classList.remove("tutorial-target"),2600);
  });
 }
}
function filterTutorialCards(query){
 const term=String(query||"").trim().toLocaleLowerCase("pt-BR");let visible=0;
 document.querySelectorAll("#command-tutorial-grid .command-tutorial-card").forEach(card=>{
  const show=!term||card.dataset.searchable.includes(term);card.hidden=!show;if(show)visible++;
 });
 const empty=$("#command-tutorial-empty");if(empty)empty.hidden=visible!==0;
}
function handleTutorialAction(action){
 if(action==="tutorial-back"){commandTutorial=null;render();return;}
 if(action==="tutorial-prev"&&commandTutorial){commandTutorial.index=Math.max(0,commandTutorial.index-1);render();return;}
 if(action==="tutorial-next"&&commandTutorial){commandTutorial.index=Math.min(tutorialSteps(commandTutorial).length-1,commandTutorial.index+1);render();return;}
 if(action==="tutorial-launch")launchTutorialModule();
}
function handleCommandContentClick(event){
 if(event.target.closest("[data-command-open-learning]")){openTutorialModule();return;}
 const moduleButton=event.target.closest("[data-module]");
 if(moduleButton){
  const moduleId=moduleButton.dataset.module;
  if(!moduleById(moduleId))return;
  active=moduleId;learningOpen=false;commandTutorial=null;
  registerModuleVisit(active);closeCommandCenter();render();return;
 }
 const tutorialButton=event.target.closest("[data-tutorial-kind]");
 if(tutorialButton){startTutorial(tutorialButton.dataset.tutorialKind,tutorialButton.dataset.tutorialId);return;}
 const action=event.target.closest("[data-command-action]")?.dataset.commandAction;
 if(action)handleTutorialAction(action);
}
function handleLearningModuleClick(event){
 const leave=event.target.closest("[data-learning-action]")?.dataset.learningAction;
 if(leave==="dashboard"){learningOpen=false;commandTutorial=null;render();$("#main-content").focus({preventScroll:true});return;}
 if(leave==="catalog"){commandTutorial=null;render();return;}
 const filter=event.target.closest("[data-tutorial-filter]");
 if(filter){tutorialFilter=filter.dataset.tutorialFilter;render();return;}
 const card=event.target.closest("[data-tutorial-kind]");
 if(card){startTutorial(card.dataset.tutorialKind,card.dataset.tutorialId);return;}
 const action=event.target.closest("[data-command-action]")?.dataset.commandAction;
 if(action)handleTutorialAction(action);
}
function handleLearningModuleInput(event){
 if(event.target.id==="command-tutorial-search")filterTutorialCards(event.target.value);
}


function workspaceField(field,record={}){
 const value=record[field.key]??(field.key==="benefitsNotes"&&typeof record.benefits==="string"?record.benefits:field.type==="multiselect"?[]:"");
 const required=field.required?" required":"";
 const id="workspace-field-"+field.key;
 let control="";
 if(field.type==="category"||(["category","categoryId","categoryName","expenseCategory"].includes(field.key)&&!(field.type==="select"&&field.options?.length))){const known=TRANSACTION_CATEGORIES.some(option=>String(option[0])===String(value));control='<select id="'+id+'" name="'+field.key+'"'+required+'><option value="">Seleccionar categoria</option>'+(!known&&value?'<option value="'+esc(value)+'" selected>Valor anterior: '+esc(value)+'</option>':"")+TRANSACTION_CATEGORIES.map(option=>'<option value="'+esc(option[0])+'"'+(String(value)===String(option[0])?" selected":"")+' >'+esc(option[1])+'</option>').join("")+'</select>';}
 else if(field.type==="select"){const options=field.options??[];const known=options.some(option=>String(option[0])===String(value));control='<select id="'+id+'" name="'+field.key+'"'+required+'><option value="">Seleccionar</option>'+(!known&&value?'<option value="'+esc(value)+'" selected>Valor anterior: '+esc(value)+'</option>':"")+options.map(o=>'<option value="'+esc(o[0])+'"'+(String(value)===String(o[0])?" selected":"")+'>'+esc(o[1])+'</option>').join("")+'</select>';}
 else if(field.type==="multiselect"){const selected=new Set(Array.isArray(value)?value:[]);control='<div class="workspace-choice-list workspace-option-grid" role="group" aria-label="'+esc(field.label)+'">'+(field.options??[]).map((o,index)=>'<label class="workspace-choice workspace-option" for="'+id+'-'+index+'"><input id="'+id+'-'+index+'" type="checkbox" name="'+field.key+'" value="'+esc(o[0])+'"'+(selected.has(o[0])?" checked":"")+'><span>'+esc(o[1])+'</span></label>').join("")+'</div>';}
 else if(field.type==="checkbox")return '<label class="workspace-field workspace-field-checkbox"><input id="'+id+'" name="'+field.key+'" type="checkbox" value="true"'+(value?" checked":"")+'><span>'+esc(field.label)+'</span></label>';
 else if(field.type==="textarea")control='<textarea id="'+id+'" name="'+field.key+'" rows="3"'+required+'>'+esc(value)+'</textarea>';
 else {const type=field.type==="money"?"number":(["date","month","number","time"].includes(field.type)?field.type:"text");const shown=field.type==="money"?(value===""?"":(Number(value)/100).toFixed(2)):value;control='<input id="'+id+'" name="'+field.key+'" type="'+type+'" value="'+esc(shown)+'"'+(field.type==="money"?' min="0" step="0.01" inputmode="decimal"':"")+(field.type==="number"?' step="any"':"")+required+'>';}
 return field.type==="multiselect"?'<fieldset class="workspace-field workspace-multiselect"><legend>'+esc(field.label)+'</legend>'+control+'</fieldset>':'<div class="workspace-field"><label for="'+id+'">'+esc(field.label)+'</label>'+control+'</div>';
}
function openWorkspaceForm(collection,recordId=null){
 const spec=getWorkspacePanel(collection);if(!spec)throw new Error("Formulário operacional não encontrado.");
 const record=recordId?getWorkspaceItems(state,collection).find(item=>item.id===recordId):null;
 if(recordId&&!record)throw new Error("Registo não encontrado.");
 const returnFocus=document.activeElement;
 const heading=record?"Editar registo":"Novo registo";
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="workspace-modal"><form class="dialog workspace-dialog" id="workspace-form" role="dialog" aria-modal="true" aria-labelledby="workspace-form-title" aria-describedby="workspace-form-description"><div class="panel-head"><div><h2 id="workspace-form-title">'+heading+'</h2><p class="muted" id="workspace-form-description">'+esc(spec.title)+'</p></div><button type="button" class="icon-button" id="workspace-close" aria-label="Fechar formulário">×</button></div><div class="workspace-form-grid">'+spec.fields.map(field=>workspaceField(field,record??{})).join("")+'</div><p class="form-error" id="workspace-error" role="alert" aria-live="polite"></p><div class="workspace-discard-confirm" id="workspace-discard-confirm" hidden><p>Existem alterações ainda não guardadas.</p><div class="action-row"><button type="button" class="secondary-button" id="workspace-keep-editing">Continuar a editar</button><button type="button" class="danger-button" id="workspace-discard-changes">Descartar alterações</button></div></div><button type="submit" class="primary-button block">Guardar registo</button></form></div>');
 const modal=$("#workspace-modal"),form=$("#workspace-form"),discard=$("#workspace-discard-confirm");
 const initialValues=()=>spec.fields.map(field=>{
  if(field.type==="multiselect")return [...form.querySelectorAll('input[name="'+CSS.escape(field.key)+'"]:checked')].map(input=>input.value).sort();
  const input=form.elements.namedItem(field.key);
  if(field.type==="checkbox")return Boolean(input?.checked);
  return String(input?.value??"");
 });
 const initialSnapshot=JSON.stringify(initialValues());
 const hasChanges=()=>JSON.stringify(initialValues())!==initialSnapshot;
 const cleanup=()=>{
  document.removeEventListener("keydown",onModalKeydown);
  if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
  else $("#main-content")?.focus({preventScroll:true});
 };
 const close=()=>{
  if(hasChanges()){discard.hidden=false;$("#workspace-keep-editing").focus({preventScroll:true});return;}
  modal.remove();cleanup();
 };
 const onModalKeydown=event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close();return;}
  if(event.key!=="Tab")return;
  const focusable=[...form.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(item=>!item.hidden&&item.getClientRects().length);
  if(!focusable.length)return;
  const first=focusable[0],last=focusable[focusable.length-1];
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 };
 $("#workspace-close").onclick=close;
 $("#workspace-keep-editing").onclick=()=>{discard.hidden=true;$("#workspace-close").focus({preventScroll:true});};
 $("#workspace-discard-changes").onclick=()=>{modal.remove();cleanup();};
 document.addEventListener("keydown",onModalKeydown);
 requestAnimationFrame(()=>form.querySelector('input:not([type="hidden"]):not([disabled]),select:not([disabled]),textarea:not([disabled])')?.focus({preventScroll:true}));
 form.onsubmit=e=>{e.preventDefault();try{
  const data={};
  for(const field of spec.fields){const input=form.elements.namedItem(field.key);if(!input)continue;let value;
   if(field.type==="multiselect")value=[...form.querySelectorAll('input[name="'+CSS.escape(field.key)+'"]:checked')].map(option=>option.value);
   else if(field.type==="checkbox")value=input.checked;
   else if(field.type==="money")value=String(input.value).trim()===""?0:toCents(input.value);
   else if(field.type==="number"){
    value=input.value===""?null:Number(input.value);
    if(value!==null&&!Number.isFinite(value))throw new Error("O campo "+field.label+" precisa conter um número válido.");
   }
   else value=String(input.value??"").trim();
   if(field.required&&(value===null||value===""||(field.type==="money"&&value<=0)||(field.type==="multiselect"&&value.length===0)))throw new Error("Preencha correctamente o campo "+field.label+".");
   data[field.key]=value;
  }
  const id=record?.id??crypto.randomUUID();const nextRecord={...(record??{}),...data,id,createdAt:record?.createdAt??new Date().toISOString(),updatedAt:new Date().toISOString()};
  const isWorkspace=collection.startsWith("workspace.");const key=isWorkspace?collection.slice(10):collection;
  const list=isWorkspace?(state.financialWorkspace[key]??[]):(state[key]??[]);
  const nextList=record?list.map(item=>item.id===recordId?nextRecord:item):[...list,nextRecord];
  const nextState=isWorkspace?{...state,financialWorkspace:{...state.financialWorkspace,[key]:nextList}}:{...state,[key]:nextList};
  state=appendAudit(nextState,record?"workspace-record-updated":"workspace-record-created",collection,id,{fields:Object.keys(data)});
  save();document.removeEventListener("keydown",onModalKeydown);render();
 }catch(error){$("#workspace-error").textContent=error.message;$("#workspace-error").focus?.({preventScroll:true});}};
}
function openWorkspaceDelete(collection,recordId){
 const spec=getWorkspacePanel(collection);const item=getWorkspaceItems(state,collection).find(record=>record.id===recordId);if(!item)return;
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="workspace-delete-modal"><section class="dialog"><div class="panel-head"><h2>Excluir registo?</h2><button type="button" class="icon-button" id="workspace-delete-close">×</button></div><p>O registo de <b>'+esc(spec.title)+'</b> será removido desta área. A acção ficará no histórico de auditoria.</p><div class="action-row"><button class="secondary-button" type="button" id="workspace-delete-cancel">Cancelar</button><button class="danger-button" type="button" id="workspace-delete-confirm">Excluir definitivamente</button></div></section></div>');
 const close=()=>$("#workspace-delete-modal")?.remove();$("#workspace-delete-close").onclick=close;$("#workspace-delete-cancel").onclick=close;
 $("#workspace-delete-confirm").onclick=()=>{const isWorkspace=collection.startsWith("workspace.");const key=isWorkspace?collection.slice(10):collection;const list=isWorkspace?(state.financialWorkspace[key]??[]):(state[key]??[]);const nextList=list.filter(record=>record.id!==recordId);const nextState=isWorkspace?{...state,financialWorkspace:{...state.financialWorkspace,[key]:nextList}}:{...state,[key]:nextList};state=appendAudit(nextState,"workspace-record-deleted",collection,recordId,{title:item.name??item.title??item.course??item.provider??""});save();render();};
}
function openProjectExpenseForm(projectId){
 const project=state.projects.find(item=>item.id===projectId);if(!project)return;
 const options=state.accounts.filter(account=>account.type!=="credit").map(account=>'<option value="'+esc(account.id)+'">'+esc(account.name)+'</option>').join("");
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="project-expense-modal"><form class="dialog" id="project-expense-form"><div class="panel-head"><h2>Despesa do projecto</h2><button type="button" class="icon-button" id="project-expense-close">×</button></div><p class="muted">'+esc(project.name)+' · orçamento '+money(project.budgetCents)+'</p><label>Valor (R$)<input name="amount" type="number" min="0.01" step="0.01" required></label><label>Conta<select name="accountId" required>'+options+'</select></label><label>Data<input name="date" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><label>Descrição<input name="description" value="'+esc(project.name)+'" required></label><p class="form-error" id="project-expense-error"></p><button class="primary-button block">Registar despesa no livro</button></form></div>');
 $("#project-expense-close").onclick=()=>$("#project-expense-modal").remove();$("#project-expense-form").onsubmit=e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(e.currentTarget).entries());state=recordProjectExpense(state,projectId,{amountCents:toCents(v.amount),accountId:v.accountId,date:v.date,description:v.description});save();render();}catch(error){$("#project-expense-error").textContent=error.message;}};
}
function openAssetRevaluationForm(assetId){
 const asset=state.assets.find(item=>item.id===assetId);if(!asset)return;
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="asset-revalue-modal"><form class="dialog" id="asset-revalue-form"><div class="panel-head"><h2>Reavaliar activo</h2><button type="button" class="icon-button" id="asset-revalue-close">×</button></div><p class="muted">'+esc(asset.name)+' · valor actual '+money(asset.currentValueCents)+'</p><label>Novo valor actual (R$)<input name="value" type="number" min="0" step="0.01" required></label><label>Data da avaliação<input name="date" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><p class="form-error" id="asset-revalue-error"></p><button class="primary-button block">Guardar avaliação</button></form></div>');
 $("#asset-revalue-close").onclick=()=>$("#asset-revalue-modal").remove();$("#asset-revalue-form").onsubmit=e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(e.currentTarget).entries());state=revalueAsset(state,assetId,toCents(v.value),v.date);save();render();}catch(error){$("#asset-revalue-error").textContent=error.message;}};
}

function openUtilityPaymentForm(billId){
 const bill=(state.financialWorkspace?.utilityBills??[]).find(item=>item.id===billId);if(!bill)return;
 const paid=(bill.payments??[]).reduce((sum,item)=>sum+Number(item.amountCents||0),0);
 const total=Number(bill.actualAmountCents??bill.amountCents??0);
 const remaining=Math.max(0,total-paid);
 if(!remaining){notify("Esta conta já está integralmente paga.");return;}
 const sources=[
  ...state.accounts.filter(account=>account.type!=="credit").map(account=>({value:"account:"+account.id,label:"Conta · "+account.name})),
  ...state.creditCards.filter(card=>card.active!==false).map(card=>({value:"card:"+card.id,label:"Cartão · "+card.name}))
 ];
 const options=sources.map(item=>'<option value="'+esc(item.value)+'">'+esc(item.label)+'</option>').join("");
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="utility-payment-modal"><form class="dialog" id="utility-payment-form"><div class="panel-head"><h2>Pagamento da conta doméstica</h2><button type="button" class="icon-button" id="utility-payment-close">×</button></div><p class="muted">'+esc(bill.provider??bill.name??bill.utility??"Conta")+' · Total '+money(total)+' · Já pago '+money(paid)+' · Em aberto '+money(remaining)+'</p><label>Valor a pagar (R$)<input name="amount" type="number" min="0.01" max="'+(remaining/100).toFixed(2)+'" step="0.01" value="'+(remaining/100).toFixed(2)+'" required></label><label>Forma de pagamento<select name="source" required>'+options+'</select></label><label>Data do pagamento<input name="date" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><p class="form-error" id="utility-payment-error"></p><button class="primary-button block">Confirmar pagamento</button></form></div>');
 $("#utility-payment-close").onclick=()=>$("#utility-payment-modal").remove();
 $("#utility-payment-form").onsubmit=e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(e.currentTarget).entries());const [kind,id]=v.source.split(":");state=recordUtilityBillPayment(state,billId,{amountCents:toCents(v.amount),date:v.date,accountId:kind==="account"?id:null,cardId:kind==="card"?id:null});save();render();}catch(error){$("#utility-payment-error").textContent=error.message;}};
}

function openMeterReadingForm(){
 const bills=state.financialWorkspace?.utilityBills??[];
 const billOptions='<option value="">Sem factura associada</option>'+bills.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.provider??item.utility)+' · '+esc(item.referenceMonth??item.dueDate??"")+'</option>').join("");
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="meter-modal"><form class="dialog" id="meter-form"><div class="panel-head"><h2>Registar leitura do contador</h2><button type="button" class="icon-button" id="meter-close">×</button></div><label>Serviço<select name="utility"><option value="water">Água</option><option value="electricity">Energia</option><option value="gas">Gás</option></select></label><label>Identificador do contador<input name="meterId" value="principal" required></label><label>Leitura actual<input name="readingValue" type="number" min="0" step="any" required></label><label>Data da leitura<input name="readingDate" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><label>Unidade<input name="unit" value="m³" required></label><label>Preço por unidade (R$)<input name="unitPrice" type="number" min="0" step="0.0001"></label><label>Encargos fixos (R$)<input name="fixedCharges" type="number" min="0" step="0.01" value="0"></label><label>Factura associada<select name="billId">'+billOptions+'</select></label><label>Consumo facturado (opcional)<input name="billedConsumption" type="number" min="0" step="any"></label><p class="form-error" id="meter-error"></p><button class="primary-button block">Guardar leitura</button></form></div>');
 $("#meter-close").onclick=()=>$("#meter-modal").remove();
 $("#meter-form").onsubmit=e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(e.currentTarget).entries());state=recordMeterReading(state,{utility:v.utility,meterId:v.meterId,readingValue:Number(v.readingValue),readingDate:v.readingDate,unit:v.unit,unitPriceCents:v.unitPrice===""?null:Math.round(Number(v.unitPrice)*100),fixedChargesCents:toCents(v.fixedCharges||"0"),billId:v.billId||null});const savedReading=state.result;if(v.billId){const bill=(state.financialWorkspace?.utilityBills??[]).find(item=>item.id===v.billId);state=reconcileUtilityBillToMeter(state,v.billId,savedReading.id,{billedConsumption:v.billedConsumption===""?null:Number(v.billedConsumption),billedAmountCents:Number(bill?.actualAmountCents??bill?.amountCents??0),toleranceCents:100});}delete state.result;save();render();}catch(error){$("#meter-error").textContent=error.message;}};
}
function openInventoryBatchForm(){
 const products=state.financialWorkspace?.marketProducts??[];
 const accounts=state.accounts.filter(item=>item.type!=="credit");
 if(!products.length||!accounts.length){notify("Cadastre um produto e uma conta de pagamento antes de receber lotes.");return;}
 const productOptions=products.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.name)+'</option>').join("");
 const accountOptions=accounts.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.name)+'</option>').join("");
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="batch-modal"><form class="dialog" id="batch-form"><div class="panel-head"><h2>Receber lote de inventário</h2><button type="button" class="icon-button" id="batch-close">×</button></div><label>Produto<select name="productId">'+productOptions+'</select></label><label>Código do lote<input name="batchCode" required></label><label>Quantidade recebida<input name="quantity" type="number" min="0.001" step="any" required></label><label>Data de recebimento<input name="receivedDate" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><label>Data de validade<input name="expiryDate" type="date" required></label><label>Custo unitário (R$)<input name="unitCost" type="number" min="0" step="0.01" required></label><label>Loja<input name="store"></label><label>Stock mínimo<input name="minimum" type="number" min="0" step="any" value="0"></label><label>Conta de pagamento<select name="accountId">'+accountOptions+'</select></label><p class="form-error" id="batch-error"></p><button class="primary-button block">Guardar lote e despesa</button></form></div>');
 $("#batch-close").onclick=()=>$("#batch-modal").remove();
 $("#batch-form").onsubmit=e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(e.currentTarget).entries());const product=products.find(item=>item.id===v.productId);state=receiveInventoryBatch(state,{productId:product.id,productName:product.name,batchCode:v.batchCode,quantity:Number(v.quantity),unit:product.unit??"un",receivedDate:v.receivedDate,expiryDate:v.expiryDate,unitCostCents:toCents(v.unitCost),store:v.store,accountId:v.accountId,minimumQuantity:Number(v.minimum)});delete state.result;save();render();}catch(error){$("#batch-error").textContent=error.message;}};
}
function openInventoryConsumptionForm(){
 const products=[...new Map((state.financialWorkspace?.inventoryBatches??[]).filter(item=>item.quantityRemaining>0).map(item=>[item.productId,item])).values()];
 if(!products.length){notify("Não há lotes com stock disponível.");return;}
 const options=products.map(item=>'<option value="'+esc(item.productId)+'">'+esc(item.productName)+'</option>').join("");
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="consume-modal"><form class="dialog" id="consume-form"><div class="panel-head"><h2>Consumir inventário</h2><button type="button" class="icon-button" id="consume-close">×</button></div><label>Produto<select name="productId">'+options+'</select></label><label>Quantidade a consumir<input name="quantity" type="number" min="0.001" step="any" required></label><label>Data de consumo<input name="date" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><p class="form-error" id="consume-error"></p><button class="primary-button block">Consumir pelo lote mais próximo da validade</button></form></div>');
 $("#consume-close").onclick=()=>$("#consume-modal").remove();
 $("#consume-form").onsubmit=e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(e.currentTarget).entries());state=consumeInventoryFEFO(state,{productId:v.productId,quantity:Number(v.quantity),date:v.date});delete state.result;save();render();}catch(error){$("#consume-error").textContent=error.message;}};
}
function openTransactionAuditForm(transactionId,mode){
 const tx=state.transactions.find(item=>item.id===transactionId);if(!tx)return;
 const editing=mode==="edit";
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="transaction-audit-modal"><form class="dialog" id="transaction-audit-form"><div class="panel-head"><h2>'+(editing?"Editar movimentação":"Reverter movimentação")+'</h2><button type="button" class="icon-button" id="transaction-audit-close">×</button></div><p class="muted">'+esc(tx.description)+' · '+money(tx.amountCents)+'</p>'+(editing?'<label>Descrição<input name="description" value="'+esc(tx.description)+'" required></label><label>Valor (R$)<input name="amount" type="number" min="0.01" step="0.01" value="'+(tx.amountCents/100).toFixed(2)+'" required></label>':'<p>O registo será cancelado no saldo, mas permanecerá no histórico com a respectiva justificação.</p>')+'<label>Motivo obrigatório<textarea name="reason" minlength="3" required></textarea></label><p class="form-error" id="transaction-audit-error"></p><button class="primary-button block">'+(editing?"Guardar substituição auditada":"Confirmar reversão")+'</button></form></div>');
 $("#transaction-audit-close").onclick=()=>$("#transaction-audit-modal").remove();
 $("#transaction-audit-form").onsubmit=e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(e.currentTarget).entries());state=editing?editTransactionWithAudit(state,transactionId,{description:v.description,amountCents:toCents(v.amount)},v.reason):reverseTransactionWithAudit(state,transactionId,v.reason);save();render();}catch(error){$("#transaction-audit-error").textContent=error.message;}};
}
function openStockMovementForm(movement){
 const products=state.financialWorkspace.marketProducts??[];const accounts=state.accounts.filter(account=>account.type!=="credit");
 if(!products.length){notify("Cadastre primeiro um produto no Catálogo de produtos.");return;}
 const productOptions=products.map(product=>'<option value="'+esc(product.id)+'">'+esc(product.name)+'</option>').join("");
 const accountOptions=accounts.map(account=>'<option value="'+esc(account.id)+'">'+esc(account.name)+'</option>').join("");
 const purchase=movement==="purchase";
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="stock-modal"><form class="dialog" id="stock-form"><div class="panel-head"><h2>'+(purchase?"Registar abastecimento":"Registar consumo")+'</h2><button type="button" class="icon-button" id="stock-close">×</button></div><label>Produto<select name="productId">'+productOptions+'</select></label><label>Quantidade<input name="quantity" type="number" min="0.001" step="any" required></label><label>Stock mínimo<input name="minimum" type="number" min="0" step="any" value="0"></label><label>Data<input name="date" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label>'+(purchase?'<label>Preço unitário (R$)<input name="price" type="number" min="0.01" step="0.01" required></label><label>Loja<input name="store"></label><label>Conta de pagamento<select name="accountId">'+accountOptions+'</select></label>':'')+'<p class="form-error" id="stock-error"></p><button type="submit" class="primary-button block">Guardar movimento</button></form></div>');
 $("#stock-close").onclick=()=>$("#stock-modal").remove();
 $("#stock-form").onsubmit=e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(e.currentTarget).entries());const product=products.find(item=>item.id===v.productId);state=recordStockMovement(state,{productId:product.id,productName:product.name,quantity:Number(v.quantity),movement,minimumQuantity:Number(v.minimum),unit:product.unit,date:v.date,unitPriceCents:purchase?toCents(v.price):null,store:v.store??"",accountId:v.accountId??null});save();render();}catch(error){$("#stock-error").textContent=error.message;}};
}
function openInstallmentPlanForm(cardId){
 const card=state.creditCards.find(item=>item.id===cardId);if(!card)return;
 view.insertAdjacentHTML("afterbegin",'<div class="modal-backdrop" id="installment-modal"><form class="dialog" id="installment-form"><div class="panel-head"><h2>Parcelar compra</h2><button type="button" class="icon-button" id="installment-close">×</button></div><p class="muted">'+esc(card.name)+' · limite '+money(card.limitCents)+'</p><label>Descrição<input name="description" required></label><label>Valor total (R$)<input name="total" type="number" min="0.01" step="0.01" required></label><label>Número de parcelas<input name="count" type="number" min="2" max="60" value="3" required></label><label>Juros simples ao mês (%)<input name="interest" type="number" min="0" max="100" step="0.01" value="0"></label><label>Vencimento da primeira parcela<input name="date" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><p class="form-error" id="installment-error"></p><button type="submit" class="primary-button block">Criar plano de parcelas</button></form></div>');
 $("#installment-close").onclick=()=>$("#installment-modal").remove();
 $("#installment-form").onsubmit=e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(e.currentTarget).entries());state=createInstallmentPlan(state,{cardId,description:v.description,totalCents:toCents(v.total),installmentCount:Number(v.count),monthlyInterestPercent:Number(v.interest),firstDueDate:v.date});save();render();}catch(error){$("#installment-error").textContent=error.message;}};
}
function runForecast(){
 const result=forecastCashFlow(state,{months:Number($("#forecast-horizon")?.value??state.financialWorkspace?.settings?.forecastMonths??6),incomePercent:Number($("#forecast-income")?.value??0),expensePercent:Number($("#forecast-expense")?.value??0),referenceIncomeCents:state.financialWorkspace?.preferences?.referenceNetIncomeCents??null});
 const rows=result.projection.map(row=>'<tr><td>'+esc(row.month)+'</td><td class="right">'+money(row.netCents)+'</td><td class="right">'+money(row.projectedBalanceCents)+'</td></tr>');
 $("#forecast-result").innerHTML='<div class="workspace-result-metrics"><span>Rendimento médio <b>'+money(result.averageIncomeCents)+'</b></span><span>Despesa média <b>'+money(result.averageExpenseCents)+'</b></span><span>Saldo final <b>'+money(result.finalBalanceCents)+'</b></span></div><div class="table-wrap"><table><thead><tr><th>Mês</th><th class="right">Resultado</th><th class="right">Saldo projectado</th></tr></thead><tbody>'+rows.join("")+'</tbody></table></div><small>Base de rendimento: '+(result.incomeBasis==="profile"?"referência do perfil":"histórico confirmado")+' · Confiança: '+(result.confidence==="moderate"?"moderada":result.confidence==="low"?"baixa":"insuficiente")+' · '+result.sampleMonths+' meses com actividade nos últimos 12. Só entram movimentos confirmados; transferências e previsões são excluídas.</small>';
}
function wireWorkspaceActions(){
 view.querySelectorAll("[data-workspace-add]").forEach(button=>button.addEventListener("click",()=>openWorkspaceForm(button.dataset.workspaceAdd)));
 view.querySelectorAll("[data-workspace-edit]").forEach(button=>button.addEventListener("click",()=>openWorkspaceForm(button.dataset.workspaceEdit,button.dataset.recordId)));
 view.querySelectorAll("[data-workspace-delete]").forEach(button=>button.addEventListener("click",()=>openWorkspaceDelete(button.dataset.workspaceDelete,button.dataset.recordId)));
 view.querySelectorAll("[data-utility-pay]").forEach(button=>button.addEventListener("click",()=>openUtilityPaymentForm(button.dataset.utilityPay)));
 view.querySelector("[data-record-meter]")?.addEventListener("click",openMeterReadingForm);
 view.querySelector("[data-rollover-bills]")?.addEventListener("click",()=>{try{const result=rolloverOverdueUtilityBills(state,new Date().toISOString().slice(0,10));state=result;delete state.result;save();render();}catch(error){$("#meter-action-result").textContent=error.message;}});
 view.querySelectorAll("[data-apply-card-charges]").forEach(button=>button.addEventListener("click",()=>{try{state=applyCardFinanceCharges(state,button.dataset.applyCardCharges,new Date().toISOString().slice(0,10));delete state.result;save();render();}catch(error){notify(error.message);}}));
 view.querySelector("[data-receive-batch]")?.addEventListener("click",openInventoryBatchForm);
 view.querySelector("[data-consume-batch]")?.addEventListener("click",openInventoryConsumptionForm);
 view.querySelectorAll("[data-reverse-transaction]").forEach(button=>button.addEventListener("click",()=>openTransactionAuditForm(button.dataset.reverseTransaction,"reverse")));
 view.querySelectorAll("[data-edit-transaction]").forEach(button=>button.addEventListener("click",()=>openTransactionAuditForm(button.dataset.editTransaction,"edit")));
 view.querySelector("[data-calculate-forecast]")?.addEventListener("click",()=>{try{runForecast();}catch(error){$("#forecast-result").textContent=error.message;}});
 const scenarioSelect=$("#forecast-scenario");scenarioSelect?.addEventListener("change",()=>{const assumptions=state.financialWorkspace?.budgetScenarioAssumptions?.[scenarioSelect.value]??{incomePercent:0,variablePercent:0};$("#forecast-income").value=Number(assumptions.incomePercent??0);$("#forecast-expense").value=Number(assumptions.variablePercent??0);});
 view.querySelectorAll("[data-project-expense]").forEach(button=>button.addEventListener("click",()=>openProjectExpenseForm(button.dataset.projectExpense)));
 view.querySelectorAll("[data-revalue-asset]").forEach(button=>button.addEventListener("click",()=>openAssetRevaluationForm(button.dataset.revalueAsset)));
 view.querySelector("[data-generate-due-recurrences]")?.addEventListener("click",()=>{try{const throughDate=$("#recurrence-through-date").value;state=generateAllDueRecurrences(state,throughDate);save();$("#recurrence-generation-result").textContent=state.result.generated+" ocorrência(s) pendente(s) gerada(s).";}catch(error){$("#recurrence-generation-result").textContent=error.message;}});
 view.querySelector("[data-stock-purchase]")?.addEventListener("click",()=>openStockMovementForm("purchase"));
 view.querySelector("[data-stock-consumption]")?.addEventListener("click",()=>openStockMovementForm("consumption"));
 view.querySelector("[data-simulate-debt]")?.addEventListener("click",()=>{try{
  const extraRaw=$("#debt-extra-payment")?.value??"0";
  const result=simulateDebtAmortization(state.financialWorkspace?.liabilities??[],{extraMonthlyCents:toCents(extraRaw),strategy:$("#debt-strategy")?.value??"avalanche"});
  const debtRows=result.debts.map(debt=>'<tr><td>'+esc(debt.name)+'</td><td class="right">'+money(debt.interestPaidCents)+'</td><td class="right">'+(debt.paidOffMonth??"Não quitada")+'</td></tr>').join("");
  $("#debt-simulation-result").innerHTML='<div class="workspace-result-metrics"><span>Prazo <b>'+result.months+' meses</b></span><span>Juros estimados <b>'+money(result.totalInterestCents)+'</b></span><span>Total pago <b>'+money(result.totalPaidCents)+'</b></span></div><div class="table-wrap"><table><thead><tr><th>Dívida</th><th class="right">Juros pagos</th><th class="right">Quitação</th></tr></thead><tbody>'+debtRows+'</tbody></table></div><small>'+(result.paidOff?'Todas as dívidas são quitadas dentro do horizonte.':'A simulação atingiu o limite de 600 meses ou não encontrou amortização líquida. Reveja as taxas e pagamentos mínimos.')+' Simulação informativa; os saldos reais não foram alterados.</small>';
 }catch(error){$("#debt-simulation-result").textContent=error.message;}});
 view.querySelectorAll("[data-installment-card]").forEach(button=>button.addEventListener("click",()=>openInstallmentPlanForm(button.dataset.installmentCard)));
 view.querySelectorAll("[data-toggle-card]").forEach(button=>button.addEventListener("click",()=>{try{state=setCreditCardActive(state,button.dataset.toggleCard,button.dataset.active==="true");save();render();}catch(error){notify(error.message);}}));

}

function renderGlobalSettings(){
 const settings=readFinancialProfile(state);
 const options=(items,value)=>{const current=settings[value];const defined=current!==undefined&&current!==null&&current!=="";return (defined?"":'<option value="" selected>Não definido</option>')+items.map(([key,label])=>'<option value="'+key+'"'+(String(current??"")===key?" selected":"")+'>'+label+'</option>').join("");};
 return '<section class="global-settings"><header><p class="eyebrow">PERFIL FINANCEIRO GLOBAL</p><h2>Configuração central</h2><p>Estas premissas alimentam previsões, limites, alertas e planeamento nos restantes módulos. Altere-as quando a sua situação mudar.</p></header><form id="global-profile-form" class="global-settings-grid"><label>Situação actual<select name="employmentStatus">'+options([["employed","Empregado"],["self-employed","Trabalhador por conta própria"],["unemployed","Desempregado"],["student","Estudante"],["retired","Aposentado"],["mixed","Mais de uma situação"],["unknown","Ainda não definida"]],"employmentStatus")+'</select></label><label>Tipo de trabalho principal<select name="employmentType">'+options(EMPLOYMENT_TYPES,"employmentType")+'</select></label><label>Periodicidade de rendimento<select name="incomeFrequency">'+options([["weekly","Semanal"],["biweekly","Quinzenal"],["monthly","Mensal"],["variable","Variável"],["irregular","Irregular"]],"incomeFrequency")+'</select></label><label>Rendimento líquido mensal de referência (R$)<input name="referenceNetIncome" type="number" min="0" step="0.01" inputmode="decimal" value="'+(settings.referenceNetIncomeCents==null?"":(Number(settings.referenceNetIncomeCents)/100).toFixed(2))+'" placeholder="0,00"></label><label>Estabilidade do rendimento<select name="incomeStability">'+options([["stable","Estável"],["variable","Variável"],["seasonal","Sazonal"],["uncertain","Incerta"],["none","Sem rendimento actualmente"]],"incomeStability")+'</select></label><label>Pessoas sustentadas pelo orçamento<select name="householdSize">'+options(Array.from({length:10},(_,i)=>[String(i+1),String(i+1)+(i===0?" pessoa":" pessoas")]),"householdSize")+'</select></label><label>Disciplina financeira<select name="discipline">'+options(DISCIPLINE_MODES,"discipline")+'</select></label><label>Modo de situação financeira<select name="financialMode">'+options([["normal","Normal"],["tight","Orçamento apertado"],["recovery","Recuperação de dívidas"],["emergency","Emergência / contenção"],["transition","Transição de trabalho ou renda"]],"financialMode")+'</select></label><label>Horizonte das previsões<select name="forecastMonths">'+options([["3","3 meses"],["6","6 meses"],["12","12 meses"],["18","18 meses"],["24","24 meses"]],"forecastMonths")+'</select></label><label>Meta inicial de reserva<select name="emergencyMonths">'+options([["1","1 mês"],["2","2 meses"],["3","3 meses"],["6","6 meses"],["9","9 meses"],["12","12 meses"]],"emergencyMonths")+'</select></label><div class="global-settings-actions"><p>Não precisa preencher tudo imediatamente. Valores desconhecidos devem permanecer indefinidos, não estimados pelo sistema.</p><button class="primary-button" type="submit">Guardar configuração global</button></div></form></section>';
}

function render(){
 if(learningOpen){
  $("#page-title").textContent=commandTutorial?"Tutorial guiado":"Centro de aprendizagem";
  $("#page-subtitle").textContent=commandTutorial
   ?"Percurso completo, secção a secção e campo a campo."
   :"Biblioteca de tutoriais, guias por módulo e explicações das áreas operacionais.";
  view.innerHTML=renderTutorialModulePage();
  return;
 }
 $("#page-title").textContent=recoveryBlocked?"Recuperação":titles[active];
 $("#page-subtitle").textContent=recoveryBlocked?"Os dados guardados não passaram na validação.":"Dados ligados ao mesmo livro financeiro e estado canónico.";
 if(recoveryBlocked){
  view.innerHTML=panel("Recuperação necessária",'<p>'+esc(loaded.warning)+'</p><p>Importe um backup JSON válido para desbloquear a gravação. O conteúdo original permanece no armazenamento.</p><label class="file-button">Seleccionar backup<input id="recovery-file" type="file" accept="application/json,.json"></label>');
  $("#recovery-file").onchange=importFile;
  return;
 }
 view.innerHTML=moduleContent(active)+renderWorkspace(state,active,month)+(active==="administration"?renderGlobalSettings():"");
 wireWorkspaceActions();
 $("#global-profile-form")?.addEventListener("submit",event=>{event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget).entries());state=updateFinancialProfile(state,values);save();notify("Configuração global actualizada.");render();});
 view.querySelectorAll("[data-add]").forEach(button=>button.onclick=()=>openForm(button.dataset.add));
 view.querySelectorAll("[data-quick]").forEach(button=>button.onclick=()=>openQuickAction(button.dataset.quick,button.dataset.id));
 view.querySelector("[data-add-asset]")?.addEventListener("click",()=>openForm("asset"));
 view.querySelector("[data-add-project]")?.addEventListener("click",()=>openForm("project"));
 $("#export")?.addEventListener("click",()=>{const url=URL.createObjectURL(exportBackup(state));const anchor=document.createElement("a");anchor.href=url;anchor.download="spantial-backup.json";anchor.click();URL.revokeObjectURL(url);});
 $("#import-file")?.addEventListener("change",importFile);
 $("#month-filter").value=month;
 $("#month-filter").nextElementSibling.textContent=new Date(month+"-01T12:00:00").toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
}
async function importFile(e){const file=e.target.files?.[0];if(!file)return;try{const raw=await file.text();const parsed=JSON.parse(raw);let restored;if([1,2,3,4].includes(parsed.schemaVersion))restored=restoreBackup(parsed);else{const preview=previewLegacyImport(parsed);restored=validateLegacyImport(preview);localStorage.setItem("financial-power.recovery-backup.v1",raw);saveState(restored);}state=restored;recoveryBlocked=false;save();active="administration";render();}catch(err){notify("Importação recusada: "+err.message);}}
observeWritingFields();
observeModalPageLock();
applyTextSize(currentTextSize,false);
$("#text-size-down").addEventListener("click",()=>shiftTextSize(-1));
$("#text-size-up").addEventListener("click",()=>shiftTextSize(1));
$("#menu-toggle").addEventListener("click",openCommandCenter);
$("#command-close").addEventListener("click",()=>closeCommandCenter(true));
$("#nav-scrim").addEventListener("click",()=>closeCommandCenter(true));
$("#command-content").addEventListener("click",handleCommandContentClick);
view.addEventListener("click",handleLearningModuleClick);
view.addEventListener("input",handleLearningModuleInput);
document.addEventListener("keydown",event=>{
 if(!document.body.classList.contains("command-menu-open"))return;
 if(event.key==="Escape"){event.preventDefault();closeCommandCenter(true);return;}
 if(event.key==="Tab"){
  const focusable=[...$("#command-center").querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(item=>item.offsetParent!==null);
  if(!focusable.length)return;
  const first=focusable[0],last=focusable[focusable.length-1];
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 }
});
$("#month-filter").value=month;$("#month-filter").addEventListener("change",e=>{month=e.target.value||month;render();});
$("#today").textContent=new Intl.DateTimeFormat("pt-BR",{dateStyle:"medium"}).format(new Date());
if(loaded.status==="legacy-imported"||loaded.status==="migrated")$("#storage-status").textContent="Dados migrados";
render();
