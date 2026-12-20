undefined
test("inactive goals with remaining confirmed funds remain visible for withdrawal",()=>{
  const state=createEmptyState();
  state.accounts.push({id:"reserve",name:"Reserva",type:"reserve",openingBalanceCents:0,currency:"BRL",archivedAt:null});
  state.goals=[{id:"closed-goal",name:"Meta encerrada",targetCents:100000,reserveAccountId:"reserve",active:false}];
  state.transactions=[{id:"contribution",goalId:"closed-goal",type:"transfer",status:"confirmed",amountCents:15000,date:"2026-12-01",accountId:"cash",destinationAccountId:"reserve"}];
  const html=renderWorkspace(state,"goals-projects","2026-12");
  assert.match(html,/Meta encerrada/);
  assert.match(html,/meta inactiva/);
  assert.match(html,/data-quick="goal-withdraw" data-id="closed-goal"/);
});
