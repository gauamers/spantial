export function createWorkspaceActionController(dependencies) {
 const {
  view, $, getState, setState, save, render, notify,
  openWorkspaceForm, openWorkspaceDelete, openUtilityPaymentForm,
  openMeterReadingForm, openInventoryBatchForm, openInventoryConsumptionForm,
  openTransactionAuditForm, runForecast, openProjectExpenseForm,
  openAssetRevaluationForm, openStockMovementForm, openInstallmentPlanForm,
  rolloverOverdueUtilityBills, applyCardFinanceCharges, generateAllDueRecurrences,
  simulateDebtAmortization, setCreditCardActive, toCents, money, esc
 } = dependencies;

 function wireWorkspaceActions(){
 let state=getState();
 const commitState=nextState=>{state=nextState;setState(nextState);};
 view.querySelectorAll("[data-workspace-add]").forEach(button=>button.addEventListener("click",()=>openWorkspaceForm(button.dataset.workspaceAdd)));
 view.querySelectorAll("[data-workspace-edit]").forEach(button=>button.addEventListener("click",()=>openWorkspaceForm(button.dataset.workspaceEdit,button.dataset.recordId)));
 view.querySelectorAll("[data-workspace-delete]").forEach(button=>button.addEventListener("click",()=>openWorkspaceDelete(button.dataset.workspaceDelete,button.dataset.recordId)));
 view.querySelectorAll("[data-utility-pay]").forEach(button=>button.addEventListener("click",()=>openUtilityPaymentForm(button.dataset.utilityPay)));
 view.querySelector("[data-record-meter]")?.addEventListener("click",openMeterReadingForm);
 view.querySelector("[data-rollover-bills]")?.addEventListener("click",()=>{try{const result=rolloverOverdueUtilityBills(state,new Date().toISOString().slice(0,10));delete result.result;commitState(result);save();render();}catch(error){$("#meter-action-result").textContent=error.message;}});
 view.querySelectorAll("[data-apply-card-charges]").forEach(button=>button.addEventListener("click",()=>{try{const nextState=applyCardFinanceCharges(state,button.dataset.applyCardCharges,new Date().toISOString().slice(0,10));delete nextState.result;commitState(nextState);save();render();}catch(error){notify(error.message);}}));
 view.querySelector("[data-receive-batch]")?.addEventListener("click",openInventoryBatchForm);
 view.querySelector("[data-consume-batch]")?.addEventListener("click",openInventoryConsumptionForm);
 view.querySelectorAll("[data-reverse-transaction]").forEach(button=>button.addEventListener("click",()=>openTransactionAuditForm(button.dataset.reverseTransaction,"reverse")));
 view.querySelectorAll("[data-edit-transaction]").forEach(button=>button.addEventListener("click",()=>openTransactionAuditForm(button.dataset.editTransaction,"edit")));
 view.querySelector("[data-calculate-forecast]")?.addEventListener("click",()=>{try{runForecast();}catch(error){$("#forecast-result").textContent=error.message;}});
 const scenarioSelect=$("#forecast-scenario");scenarioSelect?.addEventListener("change",()=>{const assumptions=state.financialWorkspace?.budgetScenarioAssumptions?.[scenarioSelect.value]??{incomePercent:0,variablePercent:0};$("#forecast-income").value=Number(assumptions.incomePercent??0);$("#forecast-expense").value=Number(assumptions.variablePercent??0);});
 view.querySelectorAll("[data-project-expense]").forEach(button=>button.addEventListener("click",()=>openProjectExpenseForm(button.dataset.projectExpense)));
 view.querySelectorAll("[data-revalue-asset]").forEach(button=>button.addEventListener("click",()=>openAssetRevaluationForm(button.dataset.revalueAsset)));
 view.querySelector("[data-generate-due-recurrences]")?.addEventListener("click",()=>{try{const throughDate=$("#recurrence-through-date").value;const nextState=generateAllDueRecurrences(state,throughDate);commitState(nextState);save();$("#recurrence-generation-result").textContent=state.result.generated+" ocorrência(s) pendente(s) gerada(s).";}catch(error){$("#recurrence-generation-result").textContent=error.message;}});
 view.querySelector("[data-stock-purchase]")?.addEventListener("click",()=>openStockMovementForm("purchase"));
 view.querySelector("[data-stock-consumption]")?.addEventListener("click",()=>openStockMovementForm("consumption"));
 view.querySelector("[data-simulate-debt]")?.addEventListener("click",()=>{try{
  const extraRaw=$("#debt-extra-payment")?.value??"0";
  const result=simulateDebtAmortization(state.financialWorkspace?.liabilities??[],{extraMonthlyCents:toCents(extraRaw),strategy:$("#debt-strategy")?.value??"avalanche"});
  const debtRows=result.debts.map(debt=>'<tr><td>'+esc(debt.name)+'</td><td class="right">'+money(debt.interestPaidCents)+'</td><td class="right">'+(debt.paidOffMonth??"Não quitada")+'</td></tr>').join("");
  $("#debt-simulation-result").innerHTML='<div class="workspace-result-metrics"><span>Prazo <b>'+result.months+' meses</b></span><span>Juros estimados <b>'+money(result.totalInterestCents)+'</b></span><span>Total pago <b>'+money(result.totalPaidCents)+'</b></span></div><div class="table-wrap"><table><thead><tr><th>Dívida</th><th class="right">Juros pagos</th><th class="right">Quitação</th></tr></thead><tbody>'+debtRows+'</tbody></table></div><small>'+(result.paidOff?'Todas as dívidas são quitadas dentro do horizonte.':'A simulação atingiu o limite de 600 meses ou não encontrou amortização líquida. Reveja as taxas e pagamentos mínimos.')+' Simulação informativa; os saldos reais não foram alterados.</small>';
 }catch(error){$("#debt-simulation-result").textContent=error.message;}});
 view.querySelectorAll("[data-installment-card]").forEach(button=>button.addEventListener("click",()=>openInstallmentPlanForm(button.dataset.installmentCard)));
 view.querySelectorAll("[data-toggle-card]").forEach(button=>button.addEventListener("click",()=>{try{commitState(setCreditCardActive(state,button.dataset.toggleCard,button.dataset.active==="true"));save();render();}catch(error){notify(error.message);}}));

}

 return Object.freeze({ wireWorkspaceActions });
}
