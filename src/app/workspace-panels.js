import { ADDITIONAL_WORKSPACE_PANELS } from "./expanded-workspace-panels.js";
import { EXTENDED_WORKSPACE_PANELS } from "./extended-workspace-panels.js";

const F = (key, label, type = "text", options = null, required = false) =>
  Object.freeze({ key, label, type, options, required });

const PANEL = (title, description, collection, fields, options = {}) =>
  Array.isArray(fields)
    ? Object.freeze({ title, description, collection, fields, ...options, sourceFile: "src/app/workspace-panels.js" })
    : Object.freeze({ title, description, collection, group: fields, fields: options, sourceFile: "src/app/workspace-panels.js" });

const LEGACY_WORKSPACE_PANELS = Object.freeze({
  overview: [
    PANEL("Recebimentos a confirmar", "Registe valores que chegaram, confira o montante disponível e evite contar previsões como saldo.", "pendingReceipts", [
      F("name", "Origem do recebimento", "text", null, true), F("amountCents", "Valor recebido", "money", null, true),
      F("receivedAt", "Data de chegada", "date", null, true), F("availableCents", "Valor ainda disponível", "money"),
      F("status", "Estado", "select", [["pending","A conferir"],["confirmed","Conferido"],["partial","Parcial"]], true),
      F("notes", "Observações", "textarea")
    ]),
    PANEL("Fecho mensal", "Guarde uma fotografia do mês, compare o resultado com o planeado e registe as divergências.", "monthClosures", [
      F("month", "Mês de referência", "month", null, true), F("incomeCents", "Receitas confirmadas", "money", null, true),
      F("expenseCents", "Despesas confirmadas", "money", null, true), F("cashBalanceCents", "Saldo contado", "money"),
      F("notes", "Notas do fecho", "textarea")
    ]),
    PANEL("Acontecimentos financeiros", "Registe mudanças relevantes que ajudam a explicar variações no mês.", "reviewLogs", [
      F("title", "Acontecimento", "text", null, true), F("date", "Data", "date", null, true),
      F("impact", "Impacto", "select", [["positive","Positivo"],["neutral","Neutro"],["negative","Negativo"]]),
      F("amountCents", "Impacto estimado", "money"), F("notes", "Contexto", "textarea")
    ])
  ],
  intelligence: [
    PANEL("Cenários de decisão", "Compare hipóteses de rendimento e despesa sem alterar o livro financeiro real.", "scenarios", [
      F("name", "Nome do cenário", "text", null, true), F("incomePercent", "Variação de rendimento (%)", "number", null, true),
      F("expensePercent", "Variação de despesas (%)", "number", null, true), F("horizonMonths", "Horizonte (meses)", "number", null, true),
      F("notes", "Premissas e riscos", "textarea")
    ]),
    PANEL("Registos de análise", "Anote desvios, pequenas despesas repetidas e decisões que merecem acompanhamento.", "analysisReviews", [
      F("title", "Análise", "text", null, true), F("date", "Data", "date", null, true),
      F("category", "Categoria analisada"), F("amountCents", "Valor envolvido", "money"),
      F("notes", "Evidência e conclusão", "textarea")
    ]),
    PANEL("Alertas personalizados", "Defina um alerta com limite, antecedência e gravidade para não depender de memória.", "customReminders", [
      F("title", "Nome do alerta", "text", null, true), F("date", "Data ou vencimento", "date", null, true),
      F("advanceDays", "Antecedência (dias)", "number"), F("severity", "Gravidade", "select", [["low","Informativo"],["medium","Atenção"],["high","Crítico"]]),
      F("repeat", "Repetição", "select", [["none","Não repetir"],["weekly","Semanal"],["monthly","Mensal"],["annual","Anual"]]), F("amountCents", "Limite financeiro", "money"), F("notes", "Regra ou condição", "textarea")
    ])
  ],
  cashflow: [
    PANEL("Despesas partilhadas", "Registe quem participou numa despesa, a proporção de cada pessoa e o que falta acertar.", "sharedExpenses", [
      F("name", "Descrição", "text", null, true), F("date", "Data", "date", null, true),
      F("totalCents", "Valor total", "money", null, true), F("yourShareCents", "A sua parte", "money", null, true),
      F("participants", "Participantes", "text"), F("settled", "Acerto concluído", "checkbox"),
      F("notes", "Detalhes do rateio", "textarea")
    ]),
    PANEL("Classificação e metadados", "Crie categorias que podem ser usadas ao lançar e analisar movimentações.", "categories", [
      F("name", "Nome da categoria", "text", null, true), F("kind", "Tipo", "select", [["income","Receita"],["expense","Despesa"],["both","Ambos"]]),
      F("parent", "Categoria superior"), F("essential", "Essencial", "checkbox"), F("notes", "Descrição")
    ])
  ],
  "occasional-income": [
    PANEL("Conferência de recebimentos", "Acompanhe entradas pontuais, confirme o que chegou e informe quanto continua disponível.", "pendingReceipts", [
      F("name", "Origem", "text", null, true), F("amountCents", "Valor esperado", "money", null, true),
      F("receivedAt", "Data prevista/recebida", "date", null, true), F("availableCents", "Saldo ainda disponível", "money"),
      F("status", "Estado", "select", [["pending","Aguardando"],["confirmed","Confirmado"],["partial","Parcial"]], true),
      F("notes", "Observação ou comprovativo", "textarea")
    ])
  ],
  "income-work": [
    PANEL("Propostas e contratos", "Compare propostas por remuneração, benefícios, custos e carga horária.", "jobOffers", [
      F("company", "Empresa ou cliente", "text", null, true), F("role", "Cargo ou serviço", "text", null, true),
      F("netPayCents", "Remuneração líquida", "money", null, true), F("hoursPerWeek", "Horas por semana", "number"),
      F("benefits", "Benefícios oferecidos", "multiselect", [["meal","Vale-refeição ou alimentação"],["transport","Vale-transporte"],["health","Plano de saúde"],["dental","Plano odontológico"],["childcare","Auxílio-creche"],["commission","Comissão"],["bonus","Bónus ou participação nos resultados"],["overtime","Horas extras remuneradas"],["insurance","Seguro de vida"],["education","Auxílio-educação"],["other","Outro, detalhar abaixo"]]), F("benefitsNotes", "Outros benefícios e condições", "textarea"), F("transportCostCents", "Custo de transporte", "money"),
      F("status", "Situação", "select", [["considering","Em análise"],["accepted","Aceita"],["declined","Recusada"]]),
      F("notes", "Condições e observações", "textarea")
    ]),
    PANEL("Serviços autónomos", "Registe serviços, custos e receitas para descobrir o lucro e o valor por hora.", "serviceRecords", [
      F("client", "Cliente", "text", null, true), F("service", "Serviço prestado", "text", null, true),
      F("date", "Data", "date", null, true), F("revenueCents", "Valor recebido", "money", null, true),
      F("costCents", "Custos", "money"), F("hours", "Horas trabalhadas", "number"),
      F("status", "Estado", "select", [["quoted","Orçado"],["in_progress","Em execução"],["paid","Pago"]])
    ]),
    PANEL("Recebimentos atrasados", "Registe a origem, a data prometida e a diferença entre o previsto e o recebido.", "incomeDelays", [
      F("source", "Fonte de rendimento", "text", null, true), F("expectedDate", "Data prometida", "date", null, true),
      F("expectedCents", "Valor esperado", "money", null, true), F("receivedCents", "Valor recebido", "money"),
      F("status", "Estado", "select", [["late","Atrasado"],["partial","Parcial"],["resolved","Resolvido"]]),
      F("notes", "Histórico de contacto", "textarea")
    ])
  ],
  "financial-protection": [
    PANEL("Plano de resposta", "Transforme um cenário de perda de renda numa sequência de medidas com prazos e progresso.", "recoverySteps", [
      F("title", "Medida", "text", null, true), F("priority", "Prioridade", "select", [["high","Alta"],["medium","Média"],["low","Baixa"]]),
      F("dueDate", "Prazo", "date"), F("status", "Estado", "select", [["todo","Por fazer"],["doing","Em curso"],["done","Concluída"]]),
      F("owner", "Responsável"), F("notes", "Instruções")
    ]),
    PANEL("Cenários de choque", "Registe a hipótese de redução de rendimento, duração e reserva necessária.", "protectionScenarios", [
      F("name", "Cenário", "text", null, true), F("incomePercent", "Queda de rendimento (%)", "number", null, true),
      F("horizonMonths", "Duração (meses)", "number", null, true), F("essentialCostCents", "Custo essencial mensal", "money"),
      F("notes", "Medidas e pressupostos", "textarea")
    ])
  ],
  budget: [
    PANEL("Envelopes de orçamento", "Separe dinheiro por finalidade e acompanhe o limite disponível para cada envelope.", "envelopes", [
      F("name", "Nome do envelope", "text", null, true), F("category", "Categoria", "text", null, true),
      F("allocatedCents", "Valor reservado", "money", null, true), F("spentCents", "Valor consumido", "money"),
      F("month", "Mês", "month", null, true), F("priority", "Prioridade", "select", [["essential","Essencial"],["important","Importante"],["flexible","Flexível"]])
    ]),
    PANEL("Regras adaptativas", "Ajuste os pressupostos usados para sugerir limites por categoria.", "budgetProfiles", [
      F("name", "Nome do modo", "text", null, true), F("discipline", "Disciplina", "select", [["flexible","Flexível"],["balanced","Equilibrado"],["strict","Rigoroso"],["austerity","Austeridade"]]),
      F("savingsPercent", "Meta de poupança (%)", "number"), F("variableCutPercent", "Redução de gastos variáveis (%)", "number"),
      F("active", "Modo activo", "checkbox"), F("notes", "Regra de aplicação")
    ])
  ],
  commitments: [
    PANEL("Obrigações anuais", "Planeie impostos, matrículas, seguros, renovações e manutenção antes do vencimento.", "annualObligations", [
      F("name", "Obrigação", "text", null, true), F("amountCents", "Valor previsto", "money", null, true),
      F("dueDate", "Vencimento", "date", null, true), F("frequency", "Periodicidade", "select", [["annual","Anual"],["semester","Semestral"],["once","Única"]]),
      F("status", "Estado", "select", [["open","Em aberto"],["paid","Paga"],["postponed","Adiada"]]), F("notes", "Observações")
    ]),
    PANEL("Obrigações familiares", "Registe despesas partilhadas, responsável, valor devido e acerto.", "familyObligations", [
      F("name", "Descrição", "text", null, true), F("responsible", "Responsável", "text", null, true),
      F("amountCents", "Valor", "money", null, true), F("dueDate", "Vencimento", "date"),
      F("status", "Estado", "select", [["open","Em aberto"],["partial","Parcial"],["paid","Liquidada"]]),
      F("notes", "Detalhes")
    ]),
    PANEL("Contas domésticas", "Acompanhe água, energia, gás, telefone, internet e aluguel por ciclo.", "utilityBills", [
      F("provider", "Fornecedor", "text", null, true), F("utility", "Serviço", "select", [["water","Água"],["electricity","Energia"],["gas","Gás"],["internet","Internet"],["phone","Telefone"],["rent","Aluguel"],["other","Outro"]]),
      F("referenceMonth", "Mês de referência", "month", null, true), F("amountCents", "Valor da factura", "money", null, true),
      F("dueDate", "Vencimento", "date"), F("status", "Estado", "select", [["open","Em aberto"],["paid","Paga"],["overdue","Atrasada"]])
    ]),
    PANEL("Leituras de consumo", "Registe leitura anterior e actual para calcular o consumo de cada ciclo.", "meterReadings", [
      F("utility", "Serviço", "select", [["water","Água"],["electricity","Energia"],["gas","Gás"]], true),
      F("readAt", "Data da leitura", "date", null, true), F("previousReading", "Leitura anterior", "number", null, true),
      F("currentReading", "Leitura actual", "number", null, true), F("unit", "Unidade"), F("notes", "Observações")
    ])
  ],
  routines: [
    PANEL("Assinaturas e serviços", "Registe cobranças, renovação, período de fidelidade e prioridade de cada serviço.", "subscriptions", [
      F("name", "Serviço", "text", null, true), F("provider", "Fornecedor"), F("amountCents", "Valor por cobrança", "money", null, true),
      F("frequency", "Periodicidade", "select", [["weekly","Semanal"],["monthly","Mensal"],["quarterly","Trimestral"],["annual","Anual"]]),
      F("renewalDate", "Próxima renovação", "date"), F("status", "Estado", "select", [["active","Activa"],["paused","Pausada"],["cancelled","Cancelada"]]),
      F("usefulness", "Utilidade (1 a 5)", "number"), F("notes", "Observações")
    ]),
    PANEL("Rotinas agendadas", "Planeie tarefas e despesas que se repetem por dia, semana, mês ou ano.", "routines", [
      F("name", "Rotina", "text", null, true), F("frequency", "Frequência", "select", [["daily","Diária"],["weekly","Semanal"],["biweekly","Quinzenal"],["monthly","Mensal"],["annual","Anual"]]),
      F("nextDate", "Próxima ocorrência", "date", null, true), F("amountCents", "Valor associado", "money"),
      F("status", "Estado", "select", [["active","Activa"],["paused","Pausada"]]), F("notes", "Instruções")
    ])
  ],
  calendar: [
    PANEL("Lembretes personalizados", "Crie alertas com data, antecedência e gravidade para compromissos que não podem passar despercebidos.", "customReminders", [
      F("title", "Lembrete", "text", null, true), F("date", "Data", "date", null, true),
      F("advanceDays", "Avisar com antecedência (dias)", "number"), F("severity", "Gravidade", "select", [["low","Informativo"],["medium","Atenção"],["high","Urgente"]]),
      F("repeat", "Repetição", "select", [["none","Não repetir"],["weekly","Semanal"],["monthly","Mensal"],["annual","Anual"]]), F("amountCents", "Limite financeiro", "money"),
      F("notes", "Detalhes")
    ])
  ],
  shopping: [
    PANEL("Catálogo de produtos", "Registe produtos, unidade de compra e preço de referência para comparar fornecedores.", "marketProducts", [
      F("name", "Produto", "text", null, true), F("brand", "Marca"), F("unit", "Unidade", "select", [["unit","Unidade"],["kg","kg"],["g","g"],["l","Litro"],["ml","ml"],["pack","Pacote"]]),
      F("lastPriceCents", "Último preço", "money"), F("preferredStore", "Loja preferida"), F("notes", "Observações")
    ]),
    PANEL("Stock e reposição", "Controle quantidade disponível, nível mínimo e necessidade de reposição.", "productStock", [
      F("productName", "Produto", "text", null, true), F("quantity", "Quantidade disponível", "number", null, true),
      F("minimumQuantity", "Nível mínimo", "number", null, true), F("unit", "Unidade"), F("location", "Local de armazenamento"),
      F("expiryDate", "Validade", "date")
    ]),
    PANEL("Histórico de preços", "Guarde observações de preços por loja para acompanhar evolução e inflação pessoal.", "priceHistory", [
      F("productName", "Produto", "text", null, true), F("store", "Loja"), F("observedAt", "Data", "date", null, true),
      F("priceCents", "Preço observado", "money", null, true), F("unit", "Unidade")
    ]),
    PANEL("Lista de desejos", "Registe compras desejadas e adie decisões impulsivas com prioridade e data de revisão.", "purchaseWishlist", [
      F("name", "Produto ou objectivo", "text", null, true), F("estimatedCents", "Preço estimado", "money"),
      F("priority", "Prioridade", "select", [["high","Alta"],["medium","Média"],["low","Baixa"]]),
      F("reviewDate", "Reavaliar em", "date"), F("status", "Estado", "select", [["waiting","Em espera"],["approved","Aprovado"],["archived","Arquivado"]]),
      F("reason", "Por que precisa disto?")
    ]),
    PANEL("Planos de compra", "Compare preço à vista, entrada, parcelas, juros e custo total antes de assumir uma dívida.", "purchasePlans", [
      F("name", "Aquisição", "text", null, true), F("cashPriceCents", "Preço à vista", "money", null, true),
      F("downPaymentCents", "Entrada", "money"), F("installments", "Número de parcelas", "number"),
      F("installmentCents", "Valor da parcela", "money"), F("interestPercent", "Juros (%)", "number"),
      F("maintenanceCents", "Custo adicional", "money"), F("notes", "Condições")
    ])
  ],
  vault: [
    PANEL("Alvos de reserva", "Defina a cobertura desejada para emergência, protecção e objectivos planeados.", "reservePlans", [
      F("name", "Reserva", "text", null, true), F("targetCents", "Valor-alvo", "money", null, true),
      F("monthsCoverage", "Meses de cobertura", "number"), F("priority", "Prioridade", "select", [["high","Alta"],["medium","Média"],["low","Baixa"]]),
      F("notes", "Critério de utilização")
    ])
  ],
  "goals-projects": [
    PANEL("Acertos e despesas partilhadas", "Acompanhe participantes, quotas, valores pagos e saldo ainda devido.", "sharedExpenses", [
      F("name", "Despesa ou projecto", "text", null, true), F("totalCents", "Valor total", "money", null, true),
      F("yourShareCents", "A sua parte", "money", null, true), F("participants", "Participantes"),
      F("settled", "Totalmente acertado", "checkbox"), F("notes", "Detalhes")
    ]),
    PANEL("Investimento em educação", "Compare custo de formação, benefício esperado, prazo de retorno e grau de confiança.", "educationCases", [
      F("course", "Curso ou formação", "text", null, true), F("provider", "Instituição"),
      F("costCents", "Custo total", "money", null, true), F("expectedMonthlyBenefitCents", "Benefício mensal estimado", "money"),
      F("durationMonths", "Duração (meses)", "number"), F("confidence", "Confiança (%)", "number"),
      F("notes", "Critérios e observações", "textarea")
    ])
  ],
  "credit-assets": [
    PANEL("Dívidas e passivos", "Registe saldo, taxa, pagamento mínimo e estratégia de amortização.", "liabilities", [
      F("name", "Credor ou dívida", "text", null, true), F("balanceCents", "Saldo devedor", "money", null, true),
      F("annualInterestPercent", "Juros anuais (%)", "number"), F("interestPercent", "Juros mensais legados (%)", "number"), F("minimumPaymentCents", "Pagamento mínimo", "money"),
      F("dueDate", "Próximo vencimento", "date"), F("strategy", "Estratégia", "select", [["avalanche","Maior juro primeiro"],["snowball","Menor saldo primeiro"],["fixed","Pagamento fixo"]]),
      F("notes", "Condições")
    ]),
    PANEL("Fechos e reconciliação", "Compare saldos declarados, pagamentos realizados e divergências antes de encerrar o mês.", "financialClosures", [
      F("month", "Mês", "month", null, true), F("cardBalanceCents", "Facturas de cartão", "money"),
      F("liabilityBalanceCents", "Passivos", "money"), F("assetBalanceCents", "Activos", "money"),
      F("reconciled", "Conferência concluída", "checkbox"), F("notes", "Divergências e correcções", "textarea")
    ])
  ],
  administration: [
    PANEL("Categorias e subcategorias", "Mantenha a taxonomia usada no registo, nos orçamentos e nas análises.", "categories", [
      F("name", "Categoria", "text", null, true), F("kind", "Aplicação", "select", [["income","Receita"],["expense","Despesa"],["both","Ambos"]]),
      F("parent", "Categoria superior"), F("essential", "Essencial", "checkbox"), F("notes", "Descrição")
    ]),
    PANEL("Regras e limites de alerta", "Configure limiares de pequenos gastos, anomalias e concentração de compromissos.", "alertProfiles", [
      F("name", "Regra", "text", null, true), F("thresholdCents", "Limite em reais", "money"),
      F("percent", "Percentagem", "number"), F("enabled", "Activa", "checkbox"),
      F("notes", "Condição de disparo")
    ]),
    PANEL("Plano de recuperação", "Registe checkpoints para restaurar dados, rever backups e confirmar importações.", "recoverySteps", [
      F("title", "Verificação", "text", null, true), F("dueDate", "Data", "date"),
      F("status", "Estado", "select", [["todo","Pendente"],["doing","Em curso"],["done","Concluída"]]),
      F("notes", "Resultado e evidência", "textarea")
    ])
  ]
});

const LEGACY_BY_COLLECTION = new Map();
for (const panel of Object.values(LEGACY_WORKSPACE_PANELS).flat()) {
  if (!LEGACY_BY_COLLECTION.has(panel.collection)) LEGACY_BY_COLLECTION.set(panel.collection, panel);
}
function old(collection, group, preferredModule) {
  const preferred = LEGACY_WORKSPACE_PANELS[preferredModule]?.find(panel => panel.collection === collection);
  const panel = preferred ?? LEGACY_BY_COLLECTION.get(collection);
  if (!panel) throw new Error("Painel legado não encontrado: " + collection);
  return Object.freeze({ ...panel, group });
}
const LIFE_CATEGORY_OPTIONS = Object.freeze([["housing","Moradia e aluguel"],["water","Água"],["electricity","Electricidade"],["gas","Gás"],["internet","Internet"],["phone","Telefone"],["food","Alimentação"],["market","Supermercado"],["transport","Transporte"],["fuel","Combustível"],["health","Saúde"],["medicine","Medicamentos"],["education","Educação"],["books","Livros e materiais"],["course","Cursos"],["clothing","Vestuário"],["hygiene","Higiene pessoal"],["cleaning","Limpeza doméstica"],["maintenance","Manutenção"],["insurance","Seguros"],["taxes","Impostos e taxas"],["subscriptions","Assinaturas"],["leisure","Lazer"],["gifts","Presentes"],["pets","Animais"],["bank","Tarifas bancárias"],["debt","Dívidas"],["savings","Poupança"],["emergency","Emergências"],["other","Outros"]]);
const LIFE_CHECK_OPTIONS = Object.freeze([["need","Necessidade imediata"],["essential","Despesa essencial"],["recurring","Recorrente"],["variable","Valor variável"],["annual","Anual"],["monthly","Mensal"],["weekly","Semanal"],["due-soon","Vence em breve"],["overdue","Em atraso"],["paid","Pago"],["pending","Pendente"],["confirmed","Conferido"],["review","Precisa de revisão"],["receipt","Com comprovativo"],["contract","Tem contrato"],["cancelable","Pode cancelar"],["negotiable","Pode negociar"],["shared","Partilhado"],["personal","Pessoal"],["school","Relacionado a estudos"],["work","Relacionado a trabalho"],["home","Relacionado à casa"],["urgent","Urgente"],["planned","Planeado"],["unexpected","Imprevisto"],["protected","Protegido"],["tax-deductible","Dedutível (confirmar)"],["reimbursable","Reembolsável"],["comparison","Exige comparação"],["archive","Arquivar"]]);
const DEEPER_LIFE_PANELS = Object.freeze({
  "overview": [
    PANEL("Revisão de vida financeira", "Checklist mensal de moradia, contas, documentos e tarefas pessoais.", "lifeAdminChecklist", "Actividade e memória", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Despesas futuras", "Despesas previsíveis ainda não lançadas como compromissos confirmados.", "upcomingExpenseRegister", "Actividade e memória", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "intelligence": [
    PANEL("Comparação de alternativas", "Compare custos, critérios, riscos e evidências antes de decidir.", "decisionComparisons", "Cenários e stress tests", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Checklist de risco", "Marque sinais de alerta e medidas preventivas para cada cenário.", "riskSignalChecklists", "Cenários e stress tests", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "cashflow": [
    PANEL("Conferência de dinheiro e contas", "Compare dinheiro físico, bancos e saldos registados.", "cashPositionChecks", "Conciliação e reversão", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Movimentos por esclarecer", "Acompanhe lançamentos sem categoria, comprovativo ou confirmação.", "unresolvedMovements", "Conciliação e reversão", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "occasional-income": [
    PANEL("Catálogo de trabalhos pontuais", "Liste serviços, requisitos e valores de referência.", "sideGigCatalogue", "Auditoria e recuperação", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Comprovativos de rendimentos", "Checklist de recibos, transferências e confirmações de recebimento.", "incomeEvidenceChecklist", "Auditoria e recuperação", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "income-work": [
    PANEL("Preparação para entrevistas", "Organize documentos, deslocação, perguntas e acompanhamento.", "interviewPreparation", "Fontes e perfis de renda", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Benefícios e condições de trabalho", "Compare transporte, alimentação, horários, folgas e condições.", "employmentConditions", "Fontes e perfis de renda", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "financial-protection": [
    PANEL("Cenários de contingência", "Prepare respostas para perda de renda e despesas inesperadas.", "contingencyPlans", "Plano de resposta", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Mapa de apoios possíveis", "Registe bolsas e programas a verificar junto das entidades oficiais.", "assistanceProgramResearch", "Plano de resposta", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "budget": [
    PANEL("Regras de poupança", "Defina percentuais, limites e gatilhos para guardar dinheiro.", "savingRules", "Envelopes e distribuição", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Orçamento semanal", "Distribua o limite mensal em parcelas semanais realistas.", "weeklyBudgetPlans", "Envelopes e distribuição", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "commitments": [
    PANEL("Fornecedores domésticos", "Organize água, energia, gás, internet e serviços locais.", "householdProviders", "Compromissos a vencer", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Negociação de contas", "Acompanhe pedidos de revisão, protocolos e acordos.", "billNegotiations", "Compromissos a vencer", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "routines": [
    PANEL("Renovações anuais", "Acompanhe serviços, documentos e contratos com renovação anual.", "annualRenewalTracker", "Rotinas por calendário", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Cancelamentos pendentes", "Controle prazos, protocolos e confirmações de cancelamento.", "cancellationTracker", "Rotinas por calendário", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "calendar": [
    PANEL("Calendário escolar", "Organize matrículas, provas, entregas, férias e cursos.", "schoolCalendarItems", "Calendário mensal", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Prazos fiscais e oficiais", "Registe obrigações e prazos a confirmar em fontes oficiais.", "officialDeadlineTracker", "Calendário mensal", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "shopping": [
    PANEL("Comparação de produtos", "Compare preço, quantidade, qualidade, garantia e custo por unidade.", "productComparisons", "Planos de compra", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Checklist antes de comprar", "Verifique necessidade, orçamento, alternativas e devolução.", "purchaseDecisionChecklist", "Planos de compra", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "vault": [
    PANEL("Camadas de reserva", "Separe reserva imediata, despesas previsíveis e metas futuras.", "reserveLayers", "Objectivos de poupança", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Critérios de levantamento", "Defina quando usar uma reserva e como a recompor.", "withdrawalCriteria", "Objectivos de poupança", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "goals-projects": [
    PANEL("Acções para atingir metas", "Transforme objectivos em tarefas concretas e verificáveis.", "goalActionPlans", "Metas e camadas de reserva", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Plano de aprendizagem", "Acompanhe competências, prática, avaliações e certificados.", "learningRoadmaps", "Metas e camadas de reserva", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "credit-assets": [
    PANEL("Comparação de crédito", "Compare taxas, encargos, prazo, prestação e custo total.", "creditOfferComparisons", "Património e activos", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Manutenção de bens", "Planeie revisões, garantias, reparações e conservação.", "assetMaintenancePlans", "Património e activos", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
  "administration": [
    PANEL("Índice de arquivos", "Organize contratos, recibos, certificados e backups.", "archiveIndex", "Auditoria e recuperação", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
    PANEL("Checklist de privacidade", "Revise dados guardados e informações que não devem ser registadas.", "privacyReviewChecklist", "Auditoria e recuperação", [
      F("title","Nome ou identificação","text",null,true), F("category","Categoria","select",LIFE_CATEGORY_OPTIONS),
      F("date","Data de referência","date"), F("amountCents","Valor estimado ou observado","money"),
      F("status","Situação","select",[["planned","Planeado"],["active","Em andamento"],["pending","Pendente"],["done","Concluído"],["paused","Em espera"]]),
      F("notes","Observações e próximos passos","textarea")
    ]),
  ],
});
const BASE_WORKSPACE_PANELS = Object.freeze({
  overview: [old("monthClosures","Actividade e memória","overview"),old("reviewLogs","Actividade e memória","overview"),...ADDITIONAL_WORKSPACE_PANELS.overview],
  intelligence: [old("scenarios","Cenários e stress tests","intelligence"),old("analysisReviews","Comportamento de despesas","intelligence"),...ADDITIONAL_WORKSPACE_PANELS.intelligence],
  cashflow: [old("sharedExpenses","Conciliação e reversão","cashflow"),...ADDITIONAL_WORKSPACE_PANELS.cashflow],
  "occasional-income": [old("pendingReceipts","Aguardando conferência","overview"),...ADDITIONAL_WORKSPACE_PANELS["occasional-income"]],
  "income-work": [old("jobOffers","Ofertas e contratos","income-work"),old("serviceRecords","Serviços autónomos","income-work"),old("incomeDelays","Atrasos e divergências","income-work"),...ADDITIONAL_WORKSPACE_PANELS["income-work"]],
  "financial-protection": [old("protectionScenarios","Choque de renda","financial-protection"),old("recoverySteps","Plano de resposta","financial-protection"),...ADDITIONAL_WORKSPACE_PANELS["financial-protection"]],
  budget: [old("budgetProfiles","Orçamento por categoria","budget"),old("envelopes","Envelopes e distribuição","budget"),...ADDITIONAL_WORKSPACE_PANELS.budget],
  commitments: [old("annualObligations","Obrigações anuais","commitments"),old("familyObligations","Obrigações familiares e partilhadas","commitments"),old("utilityBills","Contas domésticas","commitments"),old("meterReadings","Contas domésticas","commitments"),...ADDITIONAL_WORKSPACE_PANELS.commitments],
  routines: [old("subscriptions","Assinaturas e cobranças","routines"),old("routines","Rotinas por calendário","routines"),...ADDITIONAL_WORKSPACE_PANELS.routines],
  calendar: [old("customReminders","Lembretes personalizados","intelligence"),...ADDITIONAL_WORKSPACE_PANELS.calendar],
  shopping: [old("marketProducts","Produtos e abastecimento","shopping"),old("productStock","Stock e reposição","shopping"),old("priceHistory","Histórico de preços","shopping"),old("purchaseWishlist","Lista de desejos e pausa de impulso","shopping"),old("purchasePlans","Planos de compra","shopping"),...ADDITIONAL_WORKSPACE_PANELS.shopping],
  vault: [old("reservePlans","Objectivos de poupança","vault"),...ADDITIONAL_WORKSPACE_PANELS.vault],
  "goals-projects": [old("educationCases","Investimento em educação","goals-projects"),...ADDITIONAL_WORKSPACE_PANELS["goals-projects"]],
  "credit-assets": [old("liabilities","Passivos e amortização","vault"),old("financialClosures","Fecho mensal","credit-assets"),...ADDITIONAL_WORKSPACE_PANELS["credit-assets"]],
  administration: [old("categories","Categorias e subcategorias","cashflow"),old("alertProfiles","Alertas e metodologia","administration"),...ADDITIONAL_WORKSPACE_PANELS.administration]
});
export const WORKSPACE_PANELS = Object.freeze(Object.fromEntries(
  Object.entries(BASE_WORKSPACE_PANELS).map(([moduleId, panels]) => [
    moduleId,
    Object.freeze([...panels, ...(DEEPER_LIFE_PANELS[moduleId] ?? []), ...(EXTENDED_WORKSPACE_PANELS[moduleId] ?? [])].map(panel => Object.freeze({
      ...panel,
      fields: Object.freeze(panel.collection === "lifeAdminChecklist"
        ? [...panel.fields, F("checklistTags","Classificações aplicáveis","multiselect",LIFE_CHECK_OPTIONS)]
        : [...panel.fields])
    })))
  ])
));

