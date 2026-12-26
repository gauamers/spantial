import { MODULES } from "./module-registry.js";
import { buildFinancialIntelligence } from "../domain/analytics/financial-intelligence.js";
import { MODULE_CONTENT } from "./module-content-map.js";
import { getCardCycleStatements, analyseSeasonalSpending, inventoryExpiryReport } from "../domain/operations/reconciliation.js";
import { calculateBalances, currentLocalISODate, isISODate, isISOMonth, selectFinancialProfileLedger } from "../domain/core/ledger.js";
import { formatMoney, assertSafeIntegerCents } from "../domain/core/money.js";
import { goalProgress } from "../domain/credit/advanced-finance.js";

import { WORKSPACE_PANELS } from "./workspace-panels.js";
import { TRANSACTION_CATEGORIES } from "../domain/finance-catalog.js";
import { nameOptionsFrom, resolveFieldControl } from "./forms/field-catalogs.js";
export { WORKSPACE_PANELS };

function getCollection(state, key) {
  if (key.startsWith("workspace.")) return state.financialWorkspace?.[key.slice(10)] ?? [];
  return state[key] ?? state.financialWorkspace?.[key] ?? [];
}

let activeCurrency = "BRL";
let activeLocale = "en-CA";
function money(cents) {
  return formatMoney(cents ?? 0, activeCurrency, activeLocale);
}

function addCents(total, value) {
  return assertSafeIntegerCents(total + value);
}

function getMonthlyFlowSeries(state, referenceMonth, count = 6) {
  const reference = isISOMonth(referenceMonth)
    ? referenceMonth : currentLocalISODate().slice(0, 7);
  const base = new Date(reference + "-01T00:00:00.000Z");
  const asOf = currentLocalISODate();
  const transactions = selectFinancialProfileLedger(state).transactions.filter(item =>
    item.status === "confirmed" &&
    item.type !== "transfer" &&
    isISODate(item.date) && item.date <= asOf
  );
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(base);
    date.setUTCMonth(date.getUTCMonth() - (count - index - 1));
    const key = date.toISOString().slice(0, 7);
    const rows = transactions.filter(item => item.date.startsWith(key));
    const income = rows.filter(item => item.type === "income")
      .reduce((sum, item) => addCents(sum, item.amountCents), 0);
    const expense = rows.filter(item => item.type === "expense")
      .reduce((sum, item) => addCents(sum, item.amountCents), 0);
    return {
      month: key,
      label: date.toLocaleDateString(activeLocale, { month: "short", timeZone: "UTC" }).replace(".", ""),
      income,
      expense,
      net: addCents(income, -expense)
    };
  });
}

function renderMonthlyBarChart(series, label = "Receitas e despesas confirmadas") {
  const width = 760;
  const baseline = 202;
  const top = 28;
  const max = Math.max(1, ...series.flatMap(item => [item.income, item.expense]));
  const hasActivity = series.some(item => item.income > 0 || item.expense > 0);
  const plotHeight = baseline - top;
  const grid = [0, 1, 2, 3].map(step => {
    const y = top + (plotHeight / 3) * step;
    return '<line class="chart-gridline" x1="48" y1="' + y.toFixed(1) + '" x2="738" y2="' + y.toFixed(1) + '"></line>';
  }).join("");
  const bars = series.map((item, index) => {
    const centre = 92 + index * 112;
    const incomeHeight = item.income / max * plotHeight;
    const expenseHeight = item.expense / max * plotHeight;
    const incomeY = baseline - incomeHeight;
    const expenseY = baseline - expenseHeight;
    return '<g class="chart-month" data-month="' + esc(item.month) + '">' +
      '<rect class="chart-bar-income" x="' + (centre - 26) + '" y="' + incomeY.toFixed(1) + '" width="24" height="' + incomeHeight.toFixed(1) + '" rx="5"><title>Receitas ' + esc(item.label) + ': ' + money(item.income) + '</title></rect>' +
      '<rect class="chart-bar-expense" x="' + (centre + 2) + '" y="' + expenseY.toFixed(1) + '" width="24" height="' + expenseHeight.toFixed(1) + '" rx="5"><title>Despesas ' + esc(item.label) + ': ' + money(item.expense) + '</title></rect>' +
      '<text class="chart-month-label" x="' + centre + '" y="232" text-anchor="middle">' + esc(item.label) + '</text>' +
      '<text class="chart-net-label" x="' + centre + '" y="251" text-anchor="middle">' + (item.net < 0 ? "−" : "") + money(Math.abs(item.net)).replace("R$", "").trim() + '</text>' +
      '</g>';
  }).join("");
  return '<div class="visual-chart-wrap"><svg class="visual-chart" viewBox="0 0 ' + width + ' 266" role="img" aria-label="' + esc(label) + '">' +
    '<title>' + esc(label) + '</title>' + grid + '<line class="chart-baseline" x1="48" y1="' + baseline + '" x2="738" y2="' + baseline + '"></line>' + bars +
    '</svg><div class="chart-legend"><span><i class="legend-income"></i>Receitas confirmadas</span><span><i class="legend-expense"></i>Despesas confirmadas</span><span class="chart-legend-note">Valores abaixo de cada mês: saldo do período</span>' + (hasActivity ? "" : '<span class="chart-empty-note">Sem movimentações confirmadas neste intervalo. O gráfico será preenchido à medida que os registos forem confirmados.</span>') + '</div></div>';
}


function renderNetTrendChart(series) {
  const values = series.map(item => item.net);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const range = Math.max(1, max - min);
  const x = index => 62 + index * 126;
  const y = value => 160 - ((value - min) / range) * 112;
  const points = series.map((item, index) => x(index) + "," + y(item.net)).join(" ");
  const zeroY = y(0);
  const dots = series.map((item, index) =>
    '<circle class="chart-net-dot" cx="' + x(index) + '" cy="' + y(item.net) + '" r="5"><title>' + esc(item.month) + ': ' + money(item.net) + '</title></circle>' +
    '<text class="chart-month-label" x="' + x(index) + '" y="194" text-anchor="middle">' + esc(item.label) + '</text>'
  ).join("");
  return '<div class="visual-chart-wrap"><svg class="visual-chart" viewBox="0 0 760 210" role="img" aria-label="Evolução do resultado líquido nos últimos seis meses">' +
    '<title>Resultado líquido mensal</title>' +
    '<line class="chart-gridline" x1="38" y1="48" x2="724" y2="48"></line>' +
    '<line class="chart-gridline" x1="38" y1="104" x2="724" y2="104"></line>' +
    '<line class="chart-zero-line" x1="38" y1="' + zeroY.toFixed(1) + '" x2="724" y2="' + zeroY.toFixed(1) + '"></line>' +
    '<polyline class="chart-net-line" points="' + points + '"></polyline>' + dots + '</svg>' +
    '<div class="chart-legend"><span><i class="legend-net"></i>Resultado líquido · entradas menos saídas confirmadas</span></div></div>';
}

function renderCategoryBars(transactions, month) {
  const totals = new Map();
  for (const item of transactions) {
    if (item.status !== "confirmed" || item.type !== "expense" || !String(item.date || "").startsWith(month)) continue;
    const category = TRANSACTION_CATEGORIES.find(option => option[0] === item.categoryId)?.[1]
      ?? item.categoryId ?? "Sem categoria";
    totals.set(category, addCents(totals.get(category) || 0, item.amountCents));
  }
  const rows = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7);
  const total = rows.reduce((sum, item) => addCents(sum, item[1]), 0);
  if (!rows.length || !total) {
    return '<div class="visual-empty">Ainda não há despesas confirmadas suficientes neste mês para desenhar a distribuição.</div>';
  }
  return '<div class="visual-category-list">' + rows.map(([name, value], index) => {
    const share = Math.min(100, Math.max(0, value / total * 100));
    return '<div class="visual-category-row"><div><strong>' + esc(name) + '</strong><span>' + money(value) + ' · ' + Math.round(share) + '%</span></div><div class="visual-category-track"><span class="visual-category-fill tone-' + (index % 6) + '" style="width:' + share.toFixed(2) + '%"></span></div></div>';
  }).join("") + '</div>';
}

function renderGauge(title, value, valueLabel, detail, tone = "blue") {
  const known = Number.isFinite(value);
  const progress = known ? Math.max(0, Math.min(100, value)) : 0;
  return '<article class="visual-gauge-card"><div class="visual-gauge tone-' + tone + '" style="--gauge-value:' + progress.toFixed(2) + '%" role="img" aria-label="' + esc(title + ": " + (known ? valueLabel : "sem dados suficientes")) + '">' +
    '<div class="visual-gauge-centre"><strong>' + esc(known ? valueLabel : "—") + '</strong><span>' + (known ? "PROGRESSO" : "SEM BASE") + '</span></div></div>' +
    '<div class="visual-gauge-copy"><strong>' + esc(title) + '</strong><p>' + esc(detail) + '</p></div></article>';
}

function renderFinancialVisualDashboard(state, month) {
  const profileLedger = selectFinancialProfileLedger(state);
  const asOf = currentLocalISODate();
  const series = getMonthlyFlowSeries(state, month, 6);
  const current = series[series.length - 1];
  const expenses = profileLedger.transactions.filter(item =>
    item.status === "confirmed" && item.type === "expense" &&
    isISODate(item.date) && item.date <= asOf
  );
  const savingsRate = current.income > 0 ? current.net / current.income * 100 : null;
  const balances = calculateBalances(profileLedger.accounts, profileLedger.transactions, asOf);
  const reserveBalance = profileLedger.accounts
    .filter(account => account.type === "reserve")
    .reduce((sum, account) => addCents(sum, Math.max(0, balances[account.id] || 0)), 0);
  const reserveTarget = (state.financialWorkspace?.reservePlans ?? [])
    .filter(plan => plan.active !== false)
    .reduce((sum, plan) => addCents(sum, Math.max(0, plan.targetCents ?? 0)), 0);
  const reserveProgress = reserveTarget > 0 ? reserveBalance / reserveTarget * 100 : null;
  const netText = money(Math.abs(current.net));
  return '<section class="visual-dashboard" data-financial-dashboard>' +
    '<header class="visual-dashboard-heading"><div><p class="eyebrow">LEITURA VISUAL</p><h2>Panorama financeiro</h2><p>Gráficos calculados a partir de movimentações confirmadas. Pendências e transferências não são tratadas como receita ou despesa.</p></div><span class="visual-period">' + esc(current.month) + '</span></header>' +
    '<div class="visual-kpi-strip">' +
      '<div><span>Entradas do mês</span><strong class="positive-value">' + money(current.income) + '</strong></div>' +
      '<div><span>Saídas do mês</span><strong class="negative-value">' + money(current.expense) + '</strong></div>' +
      '<div><span>Resultado do mês</span><strong class="' + (current.net >= 0 ? "positive-value" : "negative-value") + '">' + (current.net < 0 ? "−" : "") + netText + '</strong></div>' +
    '</div>' +
    '<div class="visual-dashboard-grid">' +
      '<section class="visual-panel visual-panel-wide"><header><h3>Fluxo de dinheiro · últimos 6 meses</h3><p>Comparação mensal entre entradas e saídas confirmadas.</p></header>' + renderMonthlyBarChart(series) + '</section>' +
      '<section class="visual-panel"><header><h3>Onde o dinheiro foi gasto</h3><p>Participação das principais categorias no período seleccionado.</p></header>' + renderCategoryBars(expenses, current.month) + '</section>' +
      '<section class="visual-panel visual-panel-full"><header><h3>Resultado líquido · 6 meses</h3><p>Mostra a diferença entre entradas e saídas em cada mês.</p></header>' + renderNetTrendChart(series) + '</section>' +
      '<section class="visual-panel"><header><h3>Indicadores de equilíbrio</h3><p>Medidores sem estimar valores ausentes.</p></header><div class="visual-gauge-grid">' +
        renderGauge("Taxa de poupança", savingsRate, savingsRate === null ? "" : savingsRate.toFixed(1).replace(".", ",") + "%", savingsRate === null ? "É necessário ter entradas confirmadas no período." : (savingsRate < 0 ? "As despesas superaram as entradas neste mês." : "Resultado líquido em relação às entradas confirmadas."), savingsRate !== null && savingsRate < 0 ? "red" : "green") +
        renderGauge("Meta de reservas", reserveProgress, reserveProgress === null ? "" : Math.round(reserveProgress) + "%", reserveTarget > 0 ? money(reserveBalance) + " acumulados de " + money(reserveTarget) + " definidos em metas de reserva." : "Defina uma meta de reserva para activar este medidor.", "blue") +
      '</div></section>' +
    '</div></section>';
}

function renderGoalProgressMeters(state) {
  const asOf=currentLocalISODate();
  const profileTransactions=selectFinancialProfileLedger(state).transactions.filter(tx=>tx.date<=asOf);
  const goals=(state.goals??[]).filter(goal=>Number.isSafeInteger(goal.targetCents)&&goal.targetCents>0).map(goal=>({goal,progress:goalProgress(goal,profileTransactions)})).filter(entry=>entry.goal.active!==false||entry.progress.contributedCents>0);
  const rows=goals.slice(0,8).map(({goal,progress})=>{
    const ratio=Math.max(0,Math.min(100,progress.ratio*100));
    const deadline=goal.deadline||"not set";
    const stateLabel=goal.active===false?" · inactive goal":"";
    return '<article class="budget-meter" data-goal-progress="'+esc(goal.id)+'"><div><strong>'+esc(goal.name)+'</strong><b>'+money(progress.contributedCents)+' / '+money(goal.targetCents)+'</b></div><div class="budget-track"><span style="width:'+ratio.toFixed(2)+'%"></span></div><small>'+Math.round(ratio)+'% reached · remaining '+money(progress.remainingCents)+' · deadline '+esc(deadline)+stateLabel+'</small><button type="button" class="secondary-button" data-quick="goal-withdraw" data-id="'+esc(goal.id)+'" aria-label="Withdraw from goal '+esc(goal.name)+'">Withdraw</button></article>';
  }).join("");
  if(!rows)return "";
  return '<section class="workspace-card visual-progress-panel" data-ledger-goal-progress><header class="workspace-card-head"><div><p class="eyebrow">EVOLUÇÃO DE OBJECTIVOS</p><h2>Progresso das metas</h2><p>O progresso é calculado a partir dos aportes e resgates confirmados no livro financeiro. Previsões não são contabilizadas.</p></div><span class="workspace-count">'+goals.length+'</span></header><div class="budget-meter-list">'+rows+'</div></section>';
}


function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[char]);
}

function workspaceChoiceContext(state, allFields = [], record = {}) {
  const workspace = state?.financialWorkspace ?? {};
  return {
    hasUnit: allFields.some(item => item?.key === "unit"),
    unitValue: record.unit,
    parentOptions: nameOptionsFrom((workspace.categories ?? []).filter(item => item.id !== record.id)),
    productOptions: nameOptionsFrom(workspace.marketProducts ?? []),
    incomeSourceOptions: nameOptionsFrom(state?.incomeSources ?? [])
  };
}

function displayValue(record, originalField, allFields = [], state = {}) {
  const field = resolveFieldControl(originalField, workspaceChoiceContext(state, allFields, record));
  const value = record[field.key];
  if (value === undefined || value === null || value === "") return "";
  if (field.type === "money") return money(value);
  if (field.type === "category") return TRANSACTION_CATEGORIES.find(option => option[0] === value)?.[1] ?? String(value);
  if (field.type === "checkbox") return value ? "Sim" : "Não";
  if ((field.type === "select" || field.type === "quantity") && field.options) {
    return field.options.find(option => String(option[0]) === String(value))?.[1] ?? String(value);
  }
  return String(value);
}

function renderEditorField(originalField, record = {}, allFields = [], state = {}) {
  const field = resolveFieldControl(originalField, workspaceChoiceContext(state, allFields, record));
  const value = record[field.key] ?? "";
  const required = field.required ? " required" : "";
  const id = "ws-" + field.key;
  let control = "";
  if (field.type === "category") {
    const known = TRANSACTION_CATEGORIES.some(option => String(option[0]) === String(value));
    control = '<select id="' + id + '" name="' + field.key + '"' + required + '>' +
      '<option value="">Seleccionar categoria</option>' +
      (!known && value ? '<option value="' + esc(value) + '" selected>Categoria anterior: ' + esc(value) + '</option>' : "") +
      TRANSACTION_CATEGORIES.map(option => '<option value="' + esc(option[0]) + '"' + (String(value) === String(option[0]) ? " selected" : "") + '>' + esc(option[1]) + '</option>').join("") +
      "</select>";
  } else if (field.type === "select" || field.type === "quantity") {
    const options = field.options ?? [];
    const known = options.some(option => String(option[0]) === String(value));
    control = '<select id="' + id + '" name="' + field.key + '"' + required + '>' +
      '<option value="">Seleccionar</option>' +
      (!known && value !== "" ? '<option value="' + esc(value) + '" selected>Valor anterior: ' + esc(value) + '</option>' : "") +
      options.map(option => '<option value="' + esc(option[0]) + '"' +
        (String(value) === String(option[0]) ? " selected" : "") + ">" + esc(option[1]) + "</option>").join("") +
      "</select>";
  } else if (field.type === "checkbox") {
    control = '<select id="' + id + '" name="' + field.key + '"' + required + '>' +
      '<option value="true"' + (value === true ? " selected" : '') + '>' + (activeLocale === "pt-BR" ? "Sim" : "Yes") + '</option>' +
      '<option value="false"' + (value === false ? " selected" : '') + '>' + (activeLocale === "pt-BR" ? "Não" : "No") + '</option></select>';
  } else if (field.type === "textarea") {
    control = '<textarea id="' + id + '" name="' + field.key + '" rows="3"' + required + ">" + esc(value) + "</textarea>";
  } else {
    const inputType = field.type === "money" ? "number" :
      (["date","month","number","time"].includes(field.type) ? field.type : "text");
    let inputValue = value;
    if (field.type === "money") inputValue = value === "" ? "" : (Number(value) / 100).toFixed(2);
    control = '<input id="' + id + '" name="' + field.key + '" type="' + inputType + '"' +
      (field.type === "money" ? ' inputmode="decimal" min="0" step="0.01"' :
        field.type === "number" ? ' step="' + (field.step ?? "any") + '"' : "") +
      (Number.isFinite(field.min) ? ' min="' + field.min + '"' : "") +
      (Number.isFinite(field.max) ? ' max="' + field.max + '"' : "") +
      ' value="' + esc(inputValue) + '"' + required + ">";
  }
  return '<label class="workspace-field" for="' + id + '">' + esc(field.label) + control + "</label>";
}

function renderPanel(state, spec, panelIndex = 0) {
  const items = getCollection(state, spec.collection);
  const safeItems = Array.isArray(items) ? items : [];
  const collection = esc("workspace." + spec.collection);
  const tones = ["mint", "blue", "violet", "coral", "amber", "slate"];
  const tone = tones[panelIndex % tones.length];
  const mark = spec.fields.some(field => field.type === "money") ? "¤" :
    spec.fields.some(field => field.type === "date" || field.type === "month") ? "◷" :
    spec.fields.some(field => field.type === "select" || field.type === "category") ? "⌄" : "▤";
  const rows = safeItems.map(record => {
    const recordId = record.id ?? "";
    const mainField = spec.fields.find(field => ["name","title","course","company","service","provider"].includes(field.key)) ?? spec.fields[0];
    const title = displayValue(record, mainField, spec.fields, state) || "Registo sem título";
    const details = spec.fields.filter(field => field.key !== mainField.key)
      .map(field => displayValue(record, field, spec.fields, state) ? '<span><b>' + esc(field.label) + ':</b> ' + esc(displayValue(record, field, spec.fields)) + "</span>" : "")
      .filter(Boolean).slice(0,4).join("");
    const utilityPaymentAction = spec.collection === "utilityBills" && record.status !== "rolled-over"
      ? '<button type="button" class="secondary-button" data-utility-pay="' + esc(recordId) + '">Registar pagamento</button>' : "";
    const subscriptionPaymentAction = spec.collection === "subscriptions" && record.status === "active"
      ? '<button type="button" class="secondary-button" data-quick="subscription-payment" data-id="' + esc(recordId) + '">Registar pagamento</button>' : "";
    const controls = recordId
      ? '<div class="workspace-record-actions">' + utilityPaymentAction + subscriptionPaymentAction + '<button type="button" class="secondary-button" data-workspace-edit="' + collection + '" data-record-id="' + esc(recordId) + '">Editar</button><button type="button" class="danger-button" data-workspace-delete="' + collection + '" data-record-id="' + esc(recordId) + '">Excluir</button></div>'
      : '<small class="workspace-legacy-note">Registo importado sem ID: edição protegida até à reconciliação.</small>';
    return '<article class="workspace-record"><div class="workspace-record-top"><strong>' + esc(title) + "</strong>" + controls + '</div><div class="workspace-record-details">' + details + "</div></article>";
  }).join("");
  const previewContext=workspaceChoiceContext(state,spec.fields);
  const previewFields=spec.fields.slice(0,4).map(field=>{
    const type=resolveFieldControl(field,previewContext).type;
    const icon=type==="money"?"R$":type==="date"||type==="month"?"◷":type==="checkbox"?"✓":["select","quantity","category"].includes(type)?"⌄":type==="textarea"?"≡":"Aa";
    return '<span class="workspace-field-chip"><i aria-hidden="true">'+icon+'</i>'+esc(field.label)+'</span>';
  }).join("");
  const remaining=spec.fields.length-previewFields.length;
  const summary='<div class="workspace-field-summary" aria-label="Informações principais desta área"><span class="workspace-field-summary-label">CAMPOS PRINCIPAIS</span><div class="workspace-field-summary-list">'+previewFields+(remaining>0?'<span class="workspace-field-more">+'+remaining+' campos</span>':"")+'</div></div>';
  return '<article class="workspace-card" data-tone="' + tone + '" data-workspace-collection="' + collection + '">' +
    '<header class="workspace-card-head"><div class="workspace-card-title-group"><span class="workspace-card-mark" aria-hidden="true">' + mark + '</span><div><p class="eyebrow">FERRAMENTA</p><h2>' + esc(spec.title) + '</h2><p>' + esc(spec.description) + '</p></div></div>' +
    '<span class="workspace-count">' + safeItems.length + '</span></header>' +
    '<div class="workspace-card-body"><div class="workspace-card-toolbar"><span>' + safeItems.length + (safeItems.length === 1 ? " registo" : " registos") + '</span><button type="button" class="workspace-add-link" data-workspace-add="' + collection + '"><span aria-hidden="true">＋</span> Adicionar</button></div>' +
    summary +
    '<div class="workspace-record-list">' + (rows || '<div class="workspace-empty"><strong>Nenhum registo ainda</strong><span>Adicione o primeiro registo para começar a organizar esta área.</span></div>') + '</div></div></article>';
}


function renderIntelligenceAnalyticsTool(state, month) {
  const asOf=currentLocalISODate();
  const all=selectFinancialProfileLedger(state).transactions.filter(tx=>
    tx.status==="confirmed"&&tx.type==="expense"&&isISODate(tx.date)&&tx.date<=asOf&&Number.isSafeInteger(tx.amountCents)&&tx.amountCents>0
  );
  const reference=isISOMonth(month)?month:currentLocalISODate().slice(0,7);
  const monthExpenses=all.filter(tx=>tx.date.startsWith(reference));
  const total=items=>items.reduce((sum,tx)=>addCents(sum,tx.amountCents),0);
  const previousDate=new Date(reference+"-01T00:00:00.000Z");
  previousDate.setUTCMonth(previousDate.getUTCMonth()-1);
  const previous=previousDate.toISOString().slice(0,7);
  const previousTotal=total(all.filter(tx=>tx.date.startsWith(previous)));
  const currentTotal=total(monthExpenses);
  const variation=previousTotal>0?((currentTotal-previousTotal)/previousTotal)*100:null;
  const threshold=Number(state.financialWorkspace?.alertRules?.smallExpenseCents??2500);
  const cutoff=new Date();
  cutoff.setDate(cutoff.getDate()-30);
  const cutoffKey=currentLocalISODate(cutoff);
  const small=all.filter(tx=>tx.date>=cutoffKey&&tx.amountCents<=threshold);
  const categories=new Map();
  for(const tx of monthExpenses){
    const category=TRANSACTION_CATEGORIES.find(option=>option[0]===tx.categoryId)?.[1]??tx.categoryId??"Sem categoria";
    categories.set(category,addCents(categories.get(category)||0,tx.amountCents));
  }
  const ranking=[...categories.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6);
  const categoryRows=ranking.map(([name,value],index)=>'<tr><td>'+(index+1)+'. '+esc(name)+'</td><td class="right">'+money(value)+'</td><td class="right">'+(currentTotal?Math.round(value/currentTotal*100):0)+'%</td></tr>').join("");
  const weeks=[];
  for(let start=1;start<=31;start+=7){
    const end=Math.min(31,start+6);
    const rows=monthExpenses.filter(tx=>{const day=Number(tx.date.slice(8,10));return day>=start&&day<=end;});
    if(rows.length)weeks.push({label:String(start).padStart(2,"0")+"–"+String(end).padStart(2,"0"),count:rows.length,value:total(rows)});
  }
  const weekRows=weeks.map(row=>'<tr><td>'+row.label+'</td><td class="right">'+row.count+'</td><td class="right">'+money(row.value)+'</td></tr>').join("");
  const trend=[];
  for(let offset=5;offset>=0;offset--){
    const date=new Date(reference+"-01T00:00:00.000Z");
    date.setUTCMonth(date.getUTCMonth()-offset);
    const key=date.toISOString().slice(0,7);
    trend.push({month:key,value:total(all.filter(tx=>tx.date.startsWith(key)))});
  }
  const trendRows=trend.map(row=>'<tr><td>'+row.month+'</td><td class="right">'+money(row.value)+'</td></tr>').join("");
  return '<section class="workspace-card workspace-calculator"><header class="workspace-card-head"><div><p class="eyebrow">LEITURA DOS GASTOS</p><h2>Indicadores e padrões de consumo</h2><p>Somente despesas confirmadas entram nesta análise. Transferências, previsões e compras ainda não confirmadas ficam de fora.</p></div></header><div class="workspace-result-metrics"><span>Despesas do mês <b>'+money(currentTotal)+'</b></span><span>Ticket médio <b>'+money(monthExpenses.length?Math.round(currentTotal/monthExpenses.length):0)+'</b></span><span>Pequenos gastos · 30 dias <b>'+money(total(small))+'</b></span><span>Quantidade de pequenos gastos <b>'+small.length+'</b></span></div><section class="visual-panel intelligence-chart-panel"><header><h3>Fluxo financeiro · últimos 6 meses</h3><p>Comparação visual de rendimentos e despesas confirmados.</p></header>' + renderMonthlyBarChart(getMonthlyFlowSeries(state, reference, 6)) + '</section><div class="workspace-form-grid"><section><h3>Variação do custo acompanhado</h3><p>'+ (variation===null?'Sem mês anterior comparável.':(variation>0?'+':'')+variation.toFixed(1).replace(".",",")+'% em relação a '+previous)+'</p><small>Referência seleccionada: '+esc(reference)+'</small></section><section><h3>Ranking de categorias</h3><div class="table-wrap"><table><thead><tr><th>Categoria</th><th class="right">Total</th><th class="right">Peso</th></tr></thead><tbody>'+(categoryRows||'<tr><td colspan="3">Sem despesas confirmadas.</td></tr>')+'</tbody></table></div></section><section><h3>Resumo semanal · blocos de 7 dias</h3><div class="table-wrap"><table><thead><tr><th>Dias</th><th class="right">Movimentos</th><th class="right">Total</th></tr></thead><tbody>'+(weekRows||'<tr><td colspan="3">Sem actividade neste mês.</td></tr>')+'</tbody></table></div></section><section><h3>Evolução das despesas · 6 meses</h3><div class="table-wrap"><table><thead><tr><th>Mês</th><th class="right">Despesas</th></tr></thead><tbody>'+trendRows+'</tbody></table></div></section></div></section>';
}

function renderForecastTool(state) {
  const asOf = currentLocalISODate();
  const tx = selectFinancialProfileLedger(state).transactions.filter(item =>
    item.status === "confirmed" && item.type !== "transfer" && isISODate(item.date) && item.date <= asOf
  );
  const configuredHorizon = Number(state.financialWorkspace?.settings?.forecastMonths ?? 6);
  const profile = state.financialWorkspace?.preferences ?? {};
  const profileIncome = profile.referenceNetIncomeCents;
  const horizons = [3,6,12,18,24,36];
  const configuredScenario = ["unemployed","recovery","emergency"].includes(profile.employmentStatus) || ["recovery","emergency"].includes(profile.financialMode) ? "conservative" : "moderate";
  const scenarioAssumptions = state.financialWorkspace?.budgetScenarioAssumptions ?? {};
  const scenario = scenarioAssumptions[configuredScenario] ?? { incomePercent:0, variablePercent:0 };
  const monthKey = asOf.slice(0,7);
  const income = tx.filter(item => item.type === "income" && item.date.startsWith(monthKey)).reduce((sum,item) => sum + item.amountCents,0);
  const expense = tx.filter(item => item.type === "expense" && item.date.startsWith(monthKey)).reduce((sum,item) => sum + item.amountCents,0);
  return '<section class="workspace-card workspace-calculator"><header class="workspace-card-head"><div><p class="eyebrow">SIMULAÇÃO DINÂMICA</p><h2>Previsão e teste de resistência</h2><p>Parta das movimentações confirmadas e aplique hipóteses sem gravar alterações no saldo.</p></div></header>' +
    '<div class="workspace-form-grid"><label class="workspace-field">Horizonte<select id="forecast-horizon">' + horizons.map(value => '<option value="'+value+'"'+(value===configuredHorizon?" selected":"")+' >'+value+' meses</option>').join("") + '</select></label>' +
    '<label class="workspace-field">Cenário<select id="forecast-scenario"><option value="conservative"'+(configuredScenario==="conservative"?" selected":"")+'>Conservador</option><option value="moderate"'+(configuredScenario==="moderate"?" selected":"")+'>Moderado</option><option value="optimistic">Optimista</option></select></label>' +
    '<label class="workspace-field">Variação de rendimento (%)<input id="forecast-income" type="number" value="'+Number(scenario.incomePercent??0)+'" step="any"></label>' +
    '<label class="workspace-field">Variação de despesas (%)<input id="forecast-expense" type="number" value="'+Number(scenario.variablePercent??0)+'" step="any"></label></div>' +
    '<div class="workspace-calculator-source"><span>Receitas confirmadas desde o início do mês: <b>' + money(income) + '</b></span><span>Despesas confirmadas desde o início do mês: <b>' + money(expense) + '</b></span><span>Referência: ' + esc(monthKey) + '</span>'+(Number.isSafeInteger(profileIncome)&&profileIncome>0?'<span>Rendimento de referência do perfil: <b>'+money(profileIncome)+'</b></span>':'<span>Sem rendimento de referência definido no perfil.</span>')+'</div>' +
    '<button type="button" class="primary-button" data-calculate-forecast>Calcular trajectória</button><div id="forecast-result" class="workspace-result" aria-live="polite"><span>Seleccione as premissas e execute a simulação.</span></div></section>';
}

function renderBudgetTool(state, month) {
  const asOf = currentLocalISODate();
  const intelligence = buildFinancialIntelligence(state, {
    asOf, month, forecastMonths:state.financialWorkspace?.settings?.forecastMonths??6
  });
  const budgets = [...intelligence.budgets, ...intelligence.envelopes];
  const limitOf = item => item.limitCents ?? item.allocatedCents ?? 0;
  const rows = budgets.map(item => {
    const limit = limitOf(item);
    const spent = item.spentCents;
    const ratio = limit > 0 ? Math.min(100, Math.round(spent / limit * 100)) : 0;
    const remaining = limit - spent;
    return '<article class="budget-meter"><div><strong>' + esc(item.name || item.categoryId || item.category || "Orçamento") + '</strong><b>' + money(spent) + ' / ' + money(limit) + '</b></div><div class="budget-track"><span style="width:' + ratio + '%" class="' + (remaining < 0 ? "over" : "") + '"></span></div><small>' + (remaining >= 0 ? "Restante: " + money(remaining) : "Excedido em " + money(Math.abs(remaining))) + '</small></article>';
  }).join("");
  const totalLimit = budgets.reduce((sum, item) => addCents(sum, limitOf(item)), 0);
  const totalSpent = budgets.reduce((sum, item) => addCents(sum, item.spentCents), 0);
  const totalExecution = totalLimit > 0 ? totalSpent / totalLimit * 100 : null;
  return '<section class="workspace-card"><header class="workspace-card-head"><div><p class="eyebrow">CONTROLO DO MÊS</p><h2>Planeado versus realizado</h2><p>O consumo é calculado a partir das despesas confirmadas no livro universal. Limites por categoria e envelopes usam os mesmos cálculos.</p></div><span class="workspace-count">' + budgets.length + '</span></header>' +
    renderGauge("Execução total do orçamento", totalExecution, totalExecution === null ? "" : Math.round(totalExecution) + "%", totalLimit > 0 ? money(totalSpent) + " utilizados de " + money(totalLimit) + " previstos nas categorias e envelopes." : "Crie limites por categoria ou envelopes para activar este medidor.", totalExecution !== null && totalExecution > 100 ? "red" : "blue") +
    (rows ? '<div class="budget-meter-list">' + rows + '</div>' : '<div class="workspace-empty"><strong>Nenhum limite definido.</strong><span>Crie um orçamento por categoria ou envelope para acompanhar o consumo.</span></div>') +
    '<button type="button" class="primary-button" data-add="budget">+ Criar orçamento</button></section>';
}

function renderRecurringBatchTool() {
 const today = currentLocalISODate();
 return '<section class="workspace-card workspace-calculator"><header class="workspace-card-head"><div><p class="eyebrow">GERAÇÃO DE OCORRÊNCIAS</p><h2>Regularizar recorrências vencidas</h2><p>Gera todos os períodos em falta até à data escolhida. Os movimentos ficam pendentes e não alteram o saldo antes da confirmação.</p></div></header><label class="workspace-field">Gerar até <input id="recurrence-through-date" type="date" value="' + today + '"></label><button type="button" class="primary-button" data-generate-due-recurrences>Gerar períodos devidos</button><div id="recurrence-generation-result" class="workspace-result" aria-live="polite"></div></section>';
}

function renderDebtAmortizationTool(state) {
  const intelligence=buildFinancialIntelligence(state,{
    asOf:currentLocalISODate(),
    month:currentLocalISODate().slice(0,7),
    forecastMonths:state.financialWorkspace?.settings?.forecastMonths??6
  });
  const debts=intelligence.debtPortfolio;
  const total=debts.reduce((sum,item)=>sum+Number(item.balanceCents||0),0);
  const creditCount=debts.filter(item=>item.source==="credit-card"||item.source==="credit-account").length;
  return '<section class="workspace-card workspace-calculator"><header class="workspace-card-head"><div><p class="eyebrow">PLANO DE AMORTIZAÇÃO</p><h2>Avalanche versus bola de neve</h2><p>Simule a ordem de quitação sem alterar saldos, registar pagamentos ou presumir taxas que não foram informadas.</p></div></header><div class="workspace-calculator-source"><span>Dívidas activas: <b>'+debts.length+'</b></span><span>Cartões e contas de crédito: <b>'+creditCount+'</b></span><span>Saldo total: <b>'+money(total)+'</b></span></div><div class="workspace-form-grid"><label class="workspace-field">Valor extra mensal (R$)<input id="debt-extra-payment" type="number" min="0" step="0.01" value="0"></label><label class="workspace-field">Estratégia<select id="debt-strategy"><option value="avalanche">Avalanche · maior juro primeiro</option><option value="snowball">Bola de neve · menor saldo primeiro</option></select></label></div><button type="button" class="primary-button" data-simulate-debt>Simular amortização</button><div id="debt-simulation-result" class="workspace-result" aria-live="polite"><span>Adicione as dívidas e execute a simulação.</span></div></section>';
}

function renderStockOperationsTool(state) {
 const grouped = new Map();
 for (const row of state.financialWorkspace.productStock ?? []) {
  if(row.status==="reversed")continue;
  const current = grouped.get(row.productId) ?? {name:row.productName,quantity:0,minimum:row.minimumQuantity??0,unit:row.unit??""};
  current.quantity += Number(row.quantityDelta??0);
  current.minimum = Number(row.minimumQuantity??current.minimum);
  grouped.set(row.productId,current);
 }
 const rows = [...grouped.values()].map(item => '<div class="budget-meter"><div><strong>' + esc(item.name) + '</strong><b>' + item.quantity + ' ' + esc(item.unit) + '</b></div><small>' + (item.quantity <= item.minimum ? 'Repor agora' : 'Stock disponível') + ' · mínimo ' + item.minimum + '</small></div>').join("");
 return '<section class="workspace-card workspace-calculator"><header class="workspace-card-head"><div><p class="eyebrow">MOVIMENTAÇÃO DE STOCK</p><h2>Abastecimento e consumo</h2><p>Compras de reposição geram despesa no livro e histórico de preços. O consumo reduz a quantidade sem criar despesa fictícia.</p></div></header>' + (rows ? '<div class="budget-meter-list">' + rows + '</div>' : '<div class="workspace-empty"><strong>Stock ainda não registado.</strong><span>Registe a primeira entrada de produtos.</span></div>') + '<button type="button" class="primary-button" data-stock-purchase>Registar abastecimento</button><button type="button" class="secondary-button" data-stock-consumption>Registar consumo</button></section>';
}
function renderReconciliationTools(state,moduleId,month){
 const ws=state.financialWorkspace??{};
 if(moduleId==="intelligence"){
  const report=analyseSeasonalSpending(selectFinancialProfileLedger(state).transactions,{throughMonth:month,months:36});
  const rows=report.seasonality.filter(item=>item.samples>0).map(item=>'<div class="budget-meter"><div><strong>'+new Date(Date.UTC(2020,item.monthNumber-1,1)).toLocaleDateString(activeLocale,{month:"long",timeZone:"UTC"})+'</strong><b>'+money(item.meanCents)+'</b></div><small>'+item.samples+' ano(s) · '+(item.lower95Cents===null?"intervalo indisponível":money(item.lower95Cents)+" a "+money(item.upper95Cents))+'</small></div>').join("");
  return '<section class="workspace-card workspace-calculator"><header class="workspace-card-head"><div><p class="eyebrow">SAZONALIDADE · 36 MESES</p><h2>Padrões anuais de despesa</h2><p>Médias por mês do calendário. Intervalos aproximados de 95%, apenas descritivos; três observações por mês são o mínimo para exibição.</p></div><span class="workspace-count">'+report.observations+'</span></header>'+(rows?'<div class="budget-meter-list">'+rows+'</div>':'<div class="workspace-empty"><strong>Histórico insuficiente.</strong><span>São necessários registos confirmados ao longo do tempo. Não serão fabricadas tendências.</span></div>')+'<p class="muted">Confiabilidade actual: '+esc(report.confidence)+' · '+esc(report.method)+'</p></section>';
 }
 if(moduleId==="credit-assets"){
  const cards=(state.creditCards??[]).map(card=>{
   const statements=getCardCycleStatements(card,selectFinancialProfileLedger(state).transactions);
   const rows=statements.slice(-4).reverse().map(item=>'<div class="budget-meter"><div><strong>Fecho '+esc(item.closingDate)+'</strong><b>'+money(item.remainingCents)+'</b></div><small>Vencimento '+esc(item.dueDate)+' · Compras '+money(item.purchasesCents)+' · Encargos '+money(item.chargesCents)+' · Pago '+money(item.paidCents)+'</small></div>').join("");
   return '<article class="workspace-record"><div class="workspace-record-top"><strong>'+esc(card.name)+'</strong><button type="button" class="secondary-button" data-apply-card-charges="'+esc(card.id)+'">Calcular encargos até hoje</button></div><div class="workspace-record-details"><span>Rotativo: '+Number(card.revolvingMonthlyPercent??0)+'% ao mês · Multa: '+money(card.lateFeeCents??0)+'</span></div>'+(rows||'<p class="muted">Ainda não há facturas com compras confirmadas.</p>')+'</article>';
  }).join("");
  return '<section class="workspace-card workspace-calculator"><header class="workspace-card-head"><div><p class="eyebrow">RECONCILIAÇÃO DE FACTURAS</p><h2>Ciclos, pagamentos e encargos</h2><p>Os pagamentos são alocados por ciclo; juros e multas só são lançados quando solicitados e ficam identificados no livro.</p></div></header>'+(cards||'<div class="workspace-empty">Cadastre um cartão para acompanhar facturas.</div>')+'</section>';
 }
 if(moduleId==="commitments"){
  const bills=(ws.utilityBills??[]).filter(item=>item.dueDate&&item.dueDate<currentLocalISODate()&&item.status!=="paid"&&!item.rolledOverTo).length;
  const readings=(ws.meterReadings??[]).slice(-6).reverse().map(item=>'<div class="budget-meter"><div><strong>'+esc(item.utility)+' · '+esc(item.meterId??"contador")+'</strong><b>'+esc(item.readingValue??item.currentReading??"")+' '+esc(item.unit??"")+'</b></div><small>'+esc(item.readingDate??item.readAt??"")+' · Consumo: '+esc(item.consumption??"não calculado")+'</small></div>').join("");
  return '<section class="workspace-card workspace-calculator"><header class="workspace-card-head"><div><p class="eyebrow">CONTADORES E CICLOS</p><h2>Leituras e reconciliação de consumo</h2><p>Leituras sucessivas calculam consumo; a factura pode ser comparada com a leitura e com a estimativa tarifária.</p></div></header><div class="workspace-record-actions"><button type="button" class="primary-button" data-record-meter>Registar leitura</button><button type="button" class="secondary-button" data-rollover-bills>Transportar contas vencidas ('+bills+')</button></div>'+(readings||'<p class="muted">Nenhuma leitura registada.</p>')+'<div id="meter-action-result" class="workspace-result" aria-live="polite"></div></section>';
 }
 if(moduleId==="shopping"){
  const today=currentLocalISODate();
  const expiry=inventoryExpiryReport(ws.inventoryBatches??[],today,30);
  const rows=expiry.slice(0,12).map(item=>'<div class="budget-meter"><div><strong>'+esc(item.productName)+' · '+esc(item.batchCode)+'</strong><b>'+Number(item.quantityRemaining)+' '+esc(item.unit)+'</b></div><small>Validade '+esc(item.expiryDate)+' · '+esc(item.expiryState)+'</small></div>').join("");
  return '<section class="workspace-card workspace-calculator"><header class="workspace-card-head"><div><p class="eyebrow">INVENTÁRIO POR LOTE</p><h2>Validades e consumo FEFO</h2><p>As saídas consomem primeiro os lotes válidos com vencimento mais próximo. Lotes expirados não são seleccionados.</p></div><span class="workspace-count">'+(ws.inventoryBatches??[]).length+'</span></header><div class="workspace-record-actions"><button type="button" class="primary-button" data-receive-batch>Receber lote</button><button type="button" class="secondary-button" data-consume-batch>Consumir stock</button></div>'+(rows||'<p class="muted">Nenhum lote cadastrado ou próximo da validade.</p>')+'</section>';
 }
 if(moduleId==="cashflow"){
  const rows=selectFinancialProfileLedger(state).transactions.filter(tx=>tx.status==="confirmed").slice(-12).reverse().map(tx=>'<article class="workspace-record"><div class="workspace-record-top"><strong>'+esc(tx.description||tx.id)+'</strong><button type="button" class="danger-button" data-reverse-transaction="'+esc(tx.id)+'">Reverter</button></div><div class="workspace-record-details"><span>'+esc(tx.date)+' · '+esc(tx.type)+' · '+money(tx.amountCents)+'</span></div></article>').join("");
  return '<section class="workspace-card workspace-calculator"><header class="workspace-card-head"><div><p class="eyebrow">AUDITORIA DO LIVRO</p><h2>Reversão rastreável</h2><p>Movimentações confirmadas podem ser anuladas com motivo obrigatório; o registo original e a trilha de auditoria permanecem preservados.</p></div></header>'+(rows||'<p class="muted">Nenhuma movimentação confirmada.</p>')+'</section>';
 }
 return "";
}

export function renderWorkspace(state, moduleId, month) {
  activeCurrency = state?.settings?.currency === "CAD" ? "CAD" : "BRL";
  try { activeLocale = globalThis.localStorage?.getItem("spantial.interface-language.v1") === "pt-BR" ? "pt-BR" : "en-CA"; }
  catch { activeLocale = "en-CA"; }
  if (!MODULES.some(module => module.id === moduleId)) return "";
  const definitions = MODULE_CONTENT[moduleId];
  const panels = WORKSPACE_PANELS[moduleId] ?? [];
  const groups = new Map((definitions?.sections ?? []).map(([title, description]) => [title, { description, panels: [] }]));
  for (const spec of panels) {
    const title = spec.group || "Ferramentas complementares";
    if (!groups.has(title)) groups.set(title, { description: "Registos e ferramentas de apoio deste módulo.", panels: [] });
    groups.get(title).panels.push(spec);
  }
  const availableGroups = [...groups.entries()].filter(([, group]) => group.panels.length > 0);
  const sectionSwitcher = availableGroups.length > 1
    ? '<nav class="workspace-section-switcher" aria-label="Categorias operacionais">' +
      '<div class="workspace-section-switcher-heading"><span>ORGANIZE SEU ESPAÇO DE TRABALHO</span><small>Selecione uma categoria para focar a visualização.</small></div>' +
      '<div class="workspace-section-switcher-tabs">' + availableGroups.map(([title, group], index) =>
        '<button type="button" class="workspace-section-tab' + (index === 0 ? ' is-active' : '') +
        '" data-workspace-section="' + index + '" aria-pressed="' + (index === 0 ? 'true' : 'false') +
        '" aria-controls="workspace-section-' + esc(moduleId) + '-' + index + '">' +
        '<span>' + esc(title) + '</span><small>' + group.panels.length + '</small></button>'
      ).join("") + '</div></nav>'
    : "";
  const groupedMarkup = availableGroups.map(([title, group], index) =>
    '<section class="workspace-group" id="workspace-section-' + esc(moduleId) + '-' + index +
    '" data-workspace-section-panel="' + index + '"' + (index === 0 ? '' : ' hidden') + '>' +
      '<header class="workspace-group-heading"><div><p class="eyebrow">SECÇÃO OPERACIONAL</p><h3>' + esc(title) + '</h3><p>' + esc(group.description) + '</p></div>' +
      '<span class="workspace-group-count">' + group.panels.length + '</span></header>' +
      '<div class="workspace-panel-list">' + group.panels.map((spec, panelIndex) => renderPanel(state, spec, panelIndex)).join("") + '</div></section>'
  ).join("");
  const extra = moduleId === "overview" ? "" :
    moduleId === "intelligence" ? renderFinancialVisualDashboard(state, month) + renderIntelligenceAnalyticsTool(state, month) + renderForecastTool(state) + renderReconciliationTools(state,moduleId,month) :
    moduleId === "budget" ? renderBudgetTool(state, month) :
    moduleId === "routines" ? renderRecurringBatchTool() :
    moduleId === "shopping" ? renderStockOperationsTool(state) + renderReconciliationTools(state,moduleId,month) :
    moduleId === "credit-assets" ? renderDebtAmortizationTool(state) + renderReconciliationTools(state,moduleId,month) :
    ["commitments","shopping","cashflow"].includes(moduleId) ? renderReconciliationTools(state,moduleId,month) : "";
  const description = definitions?.description ?? "Ferramentas operacionais e registos deste módulo.";
  return '<section class="workspace-area" data-operational-module="' + esc(moduleId) + '">' +
    '<header class="workspace-area-heading"><div><p class="eyebrow">CENTRO DE OPERAÇÕES</p><h2>Ferramentas e registos</h2><p>' + esc(description) + '</p></div>' +
    '<span class="workspace-count">' + panels.length + ' áreas</span></header>' +
    (extra || "") + (moduleId === "goals-projects" ? renderGoalProgressMeters(state) : "") +
    sectionSwitcher + '<div class="workspace-groups">' + groupedMarkup + '</div></section>';
}

export function getWorkspacePanel(collection) {
  const key = collection.startsWith("workspace.") ? collection.slice(10) : collection;
  for (const panels of Object.values(WORKSPACE_PANELS)) {
    const match = panels.find(panel => panel.collection === key);
    if (match) return match;
  }
  return null;
}

export function getWorkspaceItems(state, collection) {
  const value = getCollection(state, collection);
  return Array.isArray(value) ? value : [];
}
