const F=(key,label,type="text",options=null,required=false)=>Object.freeze({key,label,type,options,required});
const O=items=>items.map(([v,l])=>[v,l]);
const S={
 record:[F("name","Nome ou identificação","text",null,true),F("category","Categoria"),F("date","Data","date"),F("amountCents","Valor previsto ou observado","money"),F("status","Estado","select",O([["planned","Planeado"],["active","Activo"],["done","Concluído"],["paused","Pausado"]])),F("priority","Prioridade","select",O([["high","Alta"],["medium","Média"],["low","Baixa"]])),F("notes","Detalhes e observações","textarea")],
 job:[F("company","Empresa ou cliente","text",null,true),F("role","Cargo ou actividade","text",null,true),F("contractType","Tipo de vínculo","select",O([["clt","CLT"],["internship","Estágio"],["apprentice","Aprendiz"],["temporary","Temporário"],["freelance","Autónomo"],["informal","Informal"]])),F("startDate","Data de início","date"),F("monthlyPayCents","Remuneração líquida","money"),F("hoursPerWeek","Horas por semana","number"),F("status","Situação","select",O([["active","Activo"],["paused","Suspenso"],["ended","Encerrado"]])),F("notes","Condições e benefícios","textarea")],
 application:[F("company","Empresa","text",null,true),F("role","Vaga ou função","text",null,true),F("appliedAt","Data da candidatura","date"),F("channel","Canal ou origem","select",O([["company-site","Site da empresa"],["job-platform","Plataforma de emprego"],["social-network","Rede social"],["referral","Indicação pessoal"],["agency","Agência de emprego"],["walk-in","Entrega presencial"],["other","Outro"]])),F("status","Etapa","select",O([["saved","Guardada"],["sent","Enviada"],["interview","Entrevista"],["offer","Proposta"],["rejected","Recusada"],["closed","Encerrada"]])),F("followUpDate","Próximo contacto","date"),F("contact","Contacto público ou sector"),F("notes","Requisitos e observações","textarea")],
 shift:[F("employer","Empresa ou cliente","text",null,true),F("date","Dia do turno","date",null,true),F("startTime","Hora de entrada","time"),F("endTime","Hora de saída","time"),F("breakMinutes","Intervalo em minutos","number"),F("extraMinutes","Tempo adicional em minutos","number"),F("status","Estado","select",O([["planned","Planeado"],["worked","Realizado"],["missed","Não realizado"]])),F("notes","Observações","textarea")],
 payslip:[F("employer","Empregador","text",null,true),F("period","Mês de referência","month",null,true),F("grossCents","Valor bruto","money"),F("deductionsCents","Descontos","money"),F("netCents","Valor líquido recebido","money"),F("paymentDate","Data do pagamento","date"),F("checked","Conferido com recibo","checkbox"),F("notes","Observações, sem senhas","textarea")],
 utility:[F("name","Identificação da conta","text",null,true),F("provider","Fornecedor"),F("kind","Tipo","select",O([["water","Água"],["electricity","Energia"],["gas","Gás"],["internet","Internet"],["phone","Telefone"],["rent","Aluguel"],["other","Outra"]])),F("dueDate","Vencimento","date"),F("expectedCents","Valor esperado","money"),F("paidCents","Valor já pago","money"),F("status","Estado","select",O([["open","Em aberto"],["partial","Parcial"],["paid","Paga"],["late","Atrasada"]])),F("notes","Referência do ciclo","textarea")],
 meter:[F("utility","Conta medida","select",O([["water","Água"],["electricity","Energia"],["gas","Gás"]])),F("date","Data da leitura","date",null,true),F("reading","Leitura actual","number",null,true),F("previousReading","Leitura anterior","number"),F("consumption","Consumo do período","number"),F("unit","Unidade","select",O([["unit","Unidade"],["kg","Quilograma (kg)"],["g","Grama (g)"],["l","Litro (L)"],["ml","Mililitro (ml)"],["m","Metro (m)"],["cm","Centímetro (cm)"],["m3","Metro cúbico (m³)"],["kwh","Quilowatt-hora (kWh)"],["pack","Pacote"],["box","Caixa"],["pair","Par"],["other","Outra"]])),F("notes","Referência ou observação","textarea")],
 contract:[F("provider","Fornecedor ou empresa","text",null,true),F("service","Serviço contratado","text",null,true),F("startDate","Início","date"),F("renewalDate","Renovação","date"),F("monthlyCents","Custo mensal","money"),F("noticeDays","Aviso prévio em dias","number"),F("status","Estado","select",O([["active","Activo"],["paused","Pausado"],["cancelled","Cancelado"]])),F("notes","Condições e cancelamento","textarea")],
 home:[F("item","Reparação ou equipamento","text",null,true),F("reportedDate","Data identificada","date"),F("urgency","Urgência","select",O([["low","Baixa"],["medium","Média"],["high","Alta"],["critical","Crítica"]])),F("dueDate","Data pretendida","date"),F("estimatedCents","Custo estimado","money"),F("provider","Prestador"),F("status","Estado","select",O([["planned","Planeada"],["quoted","Orçada"],["done","Concluída"]])),F("notes","Detalhes","textarea")],
 education:[F("course","Curso ou qualificação","text",null,true),F("institution","Instituição"),F("status","Estado","select",O([["planned","Planeado"],["active","Em curso"],["completed","Concluído"],["paused","Pausado"]])),F("startDate","Início","date"),F("endDate","Conclusão prevista","date"),F("costCents","Custo total","money"),F("hours","Carga horária","number"),F("certificateLocation","Onde está o certificado"),F("notes","Conteúdo e observações","textarea")],
 goal:[F("name","Meta ou objectivo","text",null,true),F("reason","Por que importa","textarea"),F("targetDate","Prazo","date"),F("targetCents","Valor-alvo","money"),F("currentCents","Valor já alcançado","money"),F("priority","Prioridade","select",O([["high","Alta"],["medium","Média"],["low","Baixa"]])),F("status","Estado","select",O([["planned","Planeada"],["active","Em andamento"],["done","Concluída"]]))],
 reserve:[F("name","Reserva ou finalidade","text",null,true),F("targetCents","Valor-alvo","money"),F("currentCents","Valor actual","money"),F("monthlyCents","Aporte mensal pretendido","money"),F("targetDate","Prazo","date"),F("priority","Prioridade","select",O([["high","Alta"],["medium","Média"],["low","Baixa"]])),F("purpose","Critérios de utilização","textarea")],
 asset:[F("name","Bem ou activo","text",null,true),F("category","Categoria","select",O([["electronics","Electrónico"],["vehicle","Veículo"],["furniture","Mobiliário"],["savings","Poupança externa"],["other","Outro"]])),F("purchaseDate","Data de aquisição","date"),F("purchaseCents","Preço de aquisição","money"),F("currentCents","Valor actual estimado","money"),F("condition","Estado de conservação","select",O([["new","Novo"],["excellent","Excelente"],["good","Bom"],["fair","Regular"],["needs-repair","Precisa de reparação"]])),F("location","Local onde está guardado"),F("notes","Observações","textarea")],
 debt:[F("creditor","Credor ou dívida","text",null,true),F("balanceCents","Saldo devedor","money",null,true),F("annualInterestPercent","Juros anuais (%)","number"),F("minimumPaymentCents","Pagamento mínimo","money"),F("dueDate","Próximo vencimento","date"),F("status","Estado","select",O([["active","Activa"],["negotiating","Em negociação"],["paid","Quitada"]])),F("notes","Condições conhecidas","textarea")],
 document:[F("document","Documento","text",null,true),F("issuer","Órgão emissor"),F("issueDate","Data de emissão","date"),F("expiryDate","Validade","date"),F("renewalCostCents","Custo de renovação","money"),F("storageLocation","Onde está guardado"),F("notes","Observações, sem números ou senhas","textarea")],
 audit:[F("date","Data da revisão","date",null,true),F("area","Área analisada","text",null,true),F("issue","Problema encontrado","text",null,true),F("severity","Gravidade","select",O([["low","Baixa"],["medium","Média"],["high","Alta"]])),F("resolved","Resolvido","checkbox"),F("notes","Correcção e evidência","textarea")],
 risk:[F("name","Cenário","text",null,true),F("date","Data da avaliação","date"),F("incomeDropPercent","Queda de renda (%)","number"),F("durationMonths","Duração em meses","number"),F("essentialCents","Despesas essenciais mensais","money"),F("reserveCents","Reserva disponível","money"),F("status","Estado","select",O([["draft","Em análise"],["active","A acompanhar"],["closed","Encerrado"]])),F("notes","Premissas e respostas","textarea")],
 plan:[F("name","Plano ou perfil","text",null,true),F("period","Período","month"),F("budgetCents","Total planeado","money"),F("actualCents","Total realizado","money"),F("differenceCents","Diferença","money"),F("status","Resultado","select",O([["under","Abaixo do limite"],["on","Dentro do limite"],["over","Acima do limite"]])),F("notes","Causas e ajustes","textarea")],
 purchase:[F("item","Produto ou compra","text",null,true),F("category","Categoria"),F("store","Loja ou fornecedor"),F("quantity","Quantidade","number"),F("estimatedPriceCents","Preço estimado","money"),F("neededDate","Data pretendida","date"),F("essential","É essencial","checkbox"),F("status","Estado","select",O([["planned","Planeada"],["bought","Comprada"],["waiting","Em espera"],["cancelled","Cancelada"]]))],
 reimburse:[F("person","Pessoa ou entidade","text",null,true),F("reason","Motivo","text",null,true),F("amountCents","Valor esperado","money",null,true),F("dueDate","Data combinada","date"),F("receivedCents","Valor recebido","money"),F("status","Estado","select",O([["pending","Pendente"],["partial","Parcial"],["received","Recebido"],["cancelled","Cancelado"]])),F("notes","Histórico","textarea")],
 reminder:[F("title","Lembrete","text",null,true),F("dueDate","Data ou vencimento","date",null,true),F("advanceDays","Avisar antes (dias)","number"),F("repeat","Repetição","select",O([["none","Uma vez"],["weekly","Semanal"],["monthly","Mensal"],["annual","Anual"]])),F("severity","Gravidade","select",O([["info","Informativo"],["warning","Atenção"],["critical","Crítico"]])),F("status","Estado","select",O([["pending","Pendente"],["done","Concluído"],["dismissed","Dispensado"]])),F("notes","Contexto","textarea")],
 income:[F("source","Origem do dinheiro","text",null,true),F("kind","Tipo","select",O([["gig","Bico"],["sale","Venda"],["gift","Presente"],["refund","Reembolso"],["bonus","Prémio"],["other","Outro"]])),F("expectedCents","Valor previsto","money"),F("receivedCents","Valor recebido","money"),F("receivedDate","Data recebida","date"),F("status","Estado","select",O([["pending","A conferir"],["partial","Parcial"],["confirmed","Conferido"]])),F("purpose","Finalidade"),F("notes","Detalhes","textarea")],
 analysis:[F("title","Análise","text",null,true),F("date","Data","date",null,true),F("category","Categoria analisada"),F("amountCents","Valor envolvido","money"),F("evidence","Evidências consultadas","textarea"),F("conclusion","Conclusão","textarea")]
};
const P=(title,description,collection,group,schema)=>Object.freeze({title,description,collection,group,fields:Object.freeze(S[schema]),sourceFile:"src/app/expanded-workspace-panels.js"});
export const ADDITIONAL_WORKSPACE_PANELS=Object.freeze({
 overview:[
  P("Perfil financeiro pessoal","Fotografia de referência da situação e das prioridades actuais.","personalProfiles","Resultado e posição financeira","record"),
  P("Conferência de saldos","Compare o saldo calculado com o valor conferido manualmente.","balanceCheckIns","Resultado e posição financeira","analysis"),
  P("Plano financeiro mensal","Defina prioridades, valores e decisões que pretende proteger no mês.","monthlyPlans","Calendário resumido","plan"),
  P("Conferência diária","Verificação breve de movimentos, comprovativos e pendências.","dailyReviews","Actividade e memória","audit")
 ],
 intelligence:[
  P("Hipóteses de previsão","Registe premissas de renda, despesas e horizonte sem alterar o saldo real.","forecastAssumptions","Previsões e trajectórias","plan"),
  P("Avaliação de estabilidade","Meça cobertura de reserva, custos essenciais e fragilidades conhecidas.","riskAssessments","Estabilidade e resiliência","risk"),
  P("Padrões de consumo","Registe hábitos e despesas recorrentes para comparação ao longo do tempo.","spendingPatterns","Comportamento de despesas","analysis"),
  P("Alertas de inteligência","Defina limites para renda, saldo, despesas e vencimentos.","intelligenceAlerts","Alertas e recomendações","reminder")
 ],
 cashflow:[
  P("Reembolsos a receber","Acompanhe valores que pessoas ou entidades ainda precisam devolver.","reimbursements","Conciliação e reversão","reimburse"),
  P("Ajustes de caixa","Documente diferenças entre dinheiro contado e saldo calculado.","cashAdjustments","Livro de movimentos","analysis"),
  P("Comprovativos de movimentações","Anote onde encontrar recibos sem guardar credenciais ou dados de acesso.","transactionReceipts","Classificação e qualidade","document"),
  P("Acertos entre pessoas","Acompanhe quanto falta acertar em despesas partilhadas.","sharedSettlements","Conciliação e reversão","reimburse"),
  P("Conferência de contas","Compare manualmente extractos e valores apresentados pelo sistema.","cashReconciliations","Exportação do período","analysis")
 ],
 "occasional-income":[
  P("Rendimentos pontuais","Acompanhe bicos, vendas, presentes e pagamentos únicos.","oneOffIncome","Registar uma entrada","income"),
  P("Vendas pessoais","Registe vendas e acompanhe taxas e valor líquido.","saleRecords","Registar uma entrada","income"),
  P("Reembolsos e devoluções","Acompanhe pedidos de reembolso e cobranças a corrigir.","refundRecords","Conferência de disponibilidade","reimburse"),
  P("Presentes e apoios recebidos","Organize valores recebidos e a finalidade combinada.","giftRecords","Entradas conferidas","income"),
  P("Distribuição de uma entrada","Planeie como repartir uma entrada extraordinária antes de a gastar.","incomeAllocationPlans","Conferência de disponibilidade","plan")
 ],
 "income-work":[
  P("Perfil de emprego","Registe vínculo, cargo, datas e condições do trabalho.","employmentProfiles","Fontes e perfis de renda","job"),
  P("Candidaturas e vagas","Acompanhe currículos, contactos, entrevistas e respostas.","jobApplications","Fontes e perfis de renda","application"),
  P("Escalas e turnos","Registe horas de entrada, saída, pausas e tempo adicional.","workSchedules","Calendário de recebimentos","shift"),
  P("Recibos e pagamentos","Compare remuneração bruta, descontos e valor líquido recebido.","payslipRecords","Calendário de recebimentos","payslip")
 ],
 "financial-protection":[
  P("Revisão da reserva de emergência","Compare a reserva com as despesas essenciais e a cobertura pretendida.","emergencyFundReviews","Reserva de emergência","reserve"),
  P("Mapa de despesas essenciais","Identifique o custo mínimo de moradia, alimentação, transporte e estudos.","essentialExpensePlans","Reserva de emergência","plan"),
  P("Orçamento de emergência","Prepare um limite temporário para períodos de renda reduzida.","emergencyBudgets","Modo de emergência e renda reduzida","risk"),
  P("Checklist de emergência","Organize acções práticas para imprevistos financeiros e domésticos.","emergencyChecklists","Plano de resposta","reminder")
 ],
 budget:[
  P("Limites por categoria","Defina tectos mensais e os pontos que merecem atenção.","categoryBudgets","Orçamento por categoria","plan"),
  P("Revisões de orçamento","Compare planeamento e resultado e explique os desvios.","budgetReviews","Planeado versus realizado","plan"),
  P("Limites adaptativos","Registe limites sugeridos por médias e margens de segurança.","adaptiveLimits","Limites adaptativos","plan"),
  P("Mesada e dinheiro semanal","Planeie um valor de uso pessoal e acompanhe o saldo ao longo das semanas.","weeklyAllowance","Envelopes e distribuição","plan")
 ],
 commitments:[
  P("Contratos de moradia","Registe aluguel, caução, reajustes e datas de renovação.","housingContracts","Compromissos a vencer","contract"),
  P("Manutenção da casa","Planeie reparações, materiais, mão de obra e revisões domésticas.","homeMaintenance","Compromissos a vencer","home"),
  P("Taxas e obrigações públicas","Acompanhe matrículas, taxas e cobranças oficiais com vencimento.","publicFees","Obrigações anuais","utility")
 ],
 routines:[
  P("Auditoria de assinaturas","Revise preço, utilização e possibilidade de cancelar serviços.","subscriptionReviews","Auditoria de assinaturas","contract"),
  P("Renovações e contratos","Acompanhe renovação, fidelidade, aviso prévio e reajustes.","contractRenewals","Auditoria de assinaturas","contract"),
  P("Rotinas semanais","Organize tarefas recorrentes que têm impacto financeiro no quotidiano.","weeklyHabits","Rotinas por calendário","reminder"),
  P("Excepções de rotina","Registe ocorrências puladas ou reagendadas sem apagar a regra original.","routineExceptions","Ocorrências e excepções","reminder")
 ],
 calendar:[
  P("Agenda escolar e académica","Acompanhe provas, entregas, matrículas, inscrições e datas de cursos.","schoolDeadlines","Calendário mensal","education"),
  P("Agenda de pagamentos","Crie lembretes de vencimento com antecedência e prioridade.","paymentAlerts","Radar de 7 dias","reminder"),
  P("Compromissos e consultas","Registe reuniões, consultas e compromissos que possam gerar custos.","appointmentCalendar","Radar de 7 dias","reminder"),
  P("Validade de documentos","Acompanhe prazos sem guardar números de identificação ou credenciais.","documentExpiries","Agenda de cartões e utilidades","document"),
  P("Agenda de trabalho","Organize entrevistas, turnos, reuniões e dias de pagamento.","workCalendarEntries","Calendário mensal","shift")
 ],
 shopping:[
  P("Carrinho e lista de abastecimento","Organize itens antes de comprar e estime o custo total.","marketCart","Lista e carrinho","purchase"),
  P("Garantias e devoluções","Acompanhe prazos de garantia, troca e devolução de compras.","warrantyReturns","Planos de compra","document")
 ],
 vault:[
  P("Contribuições planeadas","Planeie aportes sem os tratar como transferências já executadas.","reserveContributions","Distribuição inteligente","reserve"),
  P("Plano de reserva de emergência","Defina o piso de segurança e as etapas para chegar à cobertura desejada.","emergencyReservePlans","Contas e saldos","reserve"),
  P("Distribuição entre objectivos","Registe como pretende repartir novos aportes entre metas e reservas.","reserveAllocations","Distribuição inteligente","plan"),
  P("Levantamentos planeados","Pondere retiradas antes de mexer numa reserva e registe o motivo.","withdrawalPlans","Reserva livre e movimentos","reserve"),
  P("Revisões de reserva","Compare o valor protegido com a meta e as necessidades actuais.","reserveReviews","Objectivos de poupança","reserve")
 ],
 "goals-projects":[
  P("Metas pessoais","Transforme objectivos de médio prazo em marcos e valores acompanháveis.","goalRoadmaps","Metas e camadas de reserva","goal"),
  P("Etapas das metas","Divida objectivos grandes em acções menores com datas definidas.","goalMilestones","Metas e camadas de reserva","goal"),
  P("Projectos pessoais","Planeie projectos com orçamento, etapas e progresso.","projectPlans","Projectos e orçamento","plan"),
  P("Trilha de competências","Registe habilidades a desenvolver e como demonstrará progresso.","courseTracker","Investimento em educação","education"),
  P("Certificados e qualificações","Mantenha um inventário de cursos concluídos e certificados emitidos.","certificateRecords","Investimento em educação","document")
 ],
 "credit-assets":[
  P("Inventário de património","Registe bens de valor sem os confundir com dinheiro disponível.","assetRegister","Património e activos","asset"),
  P("Avaliações de património","Guarde avaliações manuais para observar alterações de valor.","assetValuations","Património e activos","asset"),
  P("Pagamentos de dívidas","Acompanhe amortizações e saldos remanescentes de dívidas externas aos cartões.","debtPayments","Passivos e amortização","debt"),
  P("Comparação de financiamentos","Compare custo total, taxas, entrada e prestações antes de aceitar crédito.","financingComparisons","Parcelamentos e juros","debt")
 ],
 administration:[
  P("Índice de documentos importantes","Registe nome, validade e local seguro. Não guarde números de identificação ou credenciais.","documentIndex","Configurações e saldos de abertura","document"),
  P("Registo de cópias de segurança","Anote quando exportou backups, onde os guardou e se foram verificados.","backupRegister","Auditoria e recuperação","document"),
  P("Revisões de integridade","Documente duplicidades, registos incompletos e correcções realizadas.","dataIntegrityReviews","Integridade e armazenamento","audit"),
  P("Regras financeiras pessoais","Registe critérios para manter decisões consistentes entre meses.","financialRules","Alertas e metodologia","record")
 ]
});
