# SPANTIAL 500+ · Changelog verificável

Data: 20 de Dezembro de 2026  
Ramo: `main`  
Escopo: melhorias implementadas nesta tranche de reengenharia. Melhorias entregues antes desta iniciativa não são recontadas.

**Total nesta tranche: 65 melhorias implementadas.**  
**Meta de 500: não atingida.** O projecto não deve ser considerado concluído. O código no HEAD `79f847a5ecdad5c03594340f85886c59d9638ff3` passou `npm test` com **141 testes aprovados e 0 falhas**, além da verificação sintáctica. A execução Playwright/CI continua em andamento.

Legenda de estado:
- **Implementada · testes de domínio aprovados:** mudança no código coberta pelo último conjunto de testes já concluído.
- **Implementada · testes unitários/regressão aprovados:** código e regressões passaram em `npm test` no HEAD indicado.
- **Implementada · E2E pendente:** teste de navegador foi escrito; a execução real ainda aguarda resultado final.

## E. Sistema financeiro, saldos e datas

| ID | Arquivo/componente | Problema identificado e modificação | Verificação | Situação |
|---|---|---|---|---|
| IMP-001 | `src/domain/core/ledger.js` | Criada `currentLocalISODate` para obter a data civil local sem truncamento UTC. | Testes de data local. | Implementada · testes de domínio aprovados |
| IMP-002 | `src/domain/core/ledger.js` | Data padrão de `calculateBalances` passou de uma data futura artificial para a data local actual. | Teste de saldo padrão. | Implementada · testes de domínio aprovados |
| IMP-003 | `src/domain/core/ledger.js` | Cálculos de saldo padrão deixam de incluir movimentações datadas no futuro. | Regressão com receita futura e despesa no dia actual. | Implementada · testes de domínio aprovados |
| IMP-004 | `src/domain/core/ledger.js` | Criada validação estrita de mês ISO `AAAA-MM`, rejeitando mês 00/13. | Testes de mês inválido. | Implementada · testes de domínio aprovados |
| IMP-005 | `src/domain/analytics/financial-snapshot.js` | Snapshot passou a usar o validador de mês partilhado, em vez de aceitar qualquer `AAAA-MM`. | Testes de snapshot. | Implementada · testes de domínio aprovados |
| IMP-006 | `src/app/workspace-ui.js` | Formatador monetário duplicado foi substituído por `formatMoney` do domínio. | Testes de renderização financeira. | Implementada · testes de domínio aprovados |
| IMP-007 | `src/app/workspace-ui.js` | Somatórios de fluxo mensal usam acumulação com validação de inteiro seguro. | Regressões de agregação. | Implementada · testes de domínio aprovados |
| IMP-008 | `src/app/workspace-ui.js` | Somatórios por categoria rejeitam overflow de centavos em vez de perder precisão. | Regressões de agregação. | Implementada · testes de domínio aprovados |
| IMP-009 | `src/app/workspace-ui.js` | Ranking de despesas converte IDs de categoria em nomes do catálogo para melhorar a interpretação. | Teste de rótulo de categoria. | Implementada · testes de domínio aprovados |
| IMP-010 | `src/app/workspace-ui.js` | Janela de pequenos gastos usa subtracção de 30 dias no calendário local. | Teste do motor de inteligência. | Implementada · testes de domínio aprovados |
| IMP-011 | `src/app/workspace-ui.js` | Saldo de reserva é calculado explicitamente até à data local de referência. | Teste de reserva com movimento futuro. | Implementada · testes de domínio aprovados |
| IMP-012 | `src/app/workspace-ui.js` | Alvos de reserva ignoram planos inactivos. | Teste de renderização de reserva. | Implementada · testes de domínio aprovados |
| IMP-013 | `src/app/workspace-ui.js` | Corrigido fallback duplicado que consultava `targetCents` duas vezes e nunca usava alternativa. | Testes de renderização. | Implementada · testes de domínio aprovados |

## E. Cartões, limites e facturas

| ID | Arquivo/componente | Problema identificado e modificação | Verificação | Situação |
|---|---|---|---|---|
| IMP-014 | `src/domain/credit/advanced-finance.js` | Limite do cartão agora é validado como inteiro seguro não negativo antes do cálculo. | Testes de limite. | Implementada · testes de domínio aprovados |
| IMP-015 | `src/domain/credit/advanced-finance.js` | Total de compras confirmadas usa somatório de centavos protegido. | Teste de overflow. | Implementada · testes de domínio aprovados |
| IMP-016 | `src/domain/credit/advanced-finance.js` | Total de pagamentos confirmados usa somatório de centavos protegido. | Teste de limite disponível. | Implementada · testes de domínio aprovados |
| IMP-017 | `src/domain/credit/advanced-finance.js` | Reserva de parcelas pendentes usa somatório protegido e continua separada de compras confirmadas. | Teste de limite disponível. | Implementada · testes de domínio aprovados |
| IMP-018 | `src/domain/credit/advanced-finance.js` | Diferença final do limite disponível usa `BigInt` para impedir overflow na subtracção. | Teste com valores acima da precisão segura. | Implementada · testes de domínio aprovados |
| IMP-019 | `src/domain/credit/advanced-finance.js` | Extracto mensal valida mês de calendário com o validador partilhado. | Teste de mês 13. | Implementada · testes de domínio aprovados |
| IMP-020 | `src/domain/credit/advanced-finance.js` | Compras de factura são acumuladas com validação de centavos inteiros seguros. | Teste de overflow de compras. | Implementada · testes de domínio aprovados |
| IMP-021 | `src/domain/credit/advanced-finance.js` | Pagamentos e saldo em aberto acumulado do extracto usam somatórios protegidos. | Testes de factura e overflow. | Implementada · testes de domínio aprovados |

## D. Metas, reservas e operações relacionadas

| ID | Arquivo/componente | Problema identificado e modificação | Verificação | Situação |
|---|---|---|---|---|
| IMP-022 | `src/app/workspace-ui.js` | Medidor financeiro passou da colecção paralela de planeamento para `state.goals`, a fonte canónica. | Teste de medidor canónico. | Implementada · testes de domínio aprovados |
| IMP-023 | `src/domain/credit/advanced-finance.js` | Aportes só contam quando a transferência confirmada tem como destino a conta de reserva da meta. | Teste de direcção. | Implementada · testes de domínio aprovados |
| IMP-024 | `src/domain/credit/advanced-finance.js` | Progresso líquido subtrai transferências de resgate originadas na conta de reserva. | Teste de resgate. | Implementada · testes de domínio aprovados |
| IMP-025 | `src/domain/credit/advanced-finance.js` | Transferências com data futura não aumentam o progresso presente. | Regressão de data futura. | Implementada · testes de domínio aprovados |
| IMP-026 | `src/application/advanced-commands.js` | Aporte usa progresso líquido para validar o montante ainda disponível na meta. | Teste de limite de aporte. | Implementada · testes de domínio aprovados |
| IMP-027 | `src/application/advanced-commands.js` | Aportes confirmados com data futura são recusados. | Teste de data futura. | Implementada · testes de domínio aprovados |
| IMP-028 | `src/application/advanced-commands.js` | Criado comando `withdrawFromGoal` para resgate da reserva. | Testes de domínio e integração. | Implementada · testes de domínio aprovados |
| IMP-029 | `src/application/advanced-commands.js` | Resgate não pode exceder contribuições líquidas confirmadas da meta. | Teste de limite de resgate. | Implementada · testes de domínio aprovados |
| IMP-030 | `src/application/advanced-commands.js` | Resgate verifica saldo confirmado real da conta de reserva antes de transferir. | Teste de saldo insuficiente. | Implementada · testes de domínio aprovados |
| IMP-031 | `src/application/advanced-commands.js` | Resgate é sempre transferência interna; não cria receita ou despesa paralela. | Teste de inexistência de despesa duplicada. | Implementada · testes de domínio aprovados |
| IMP-032 | `src/application/advanced-commands.js` | Resgate recebe identificador determinístico e bloqueia duplicação do mesmo movimento. | Regressão de ID duplicado. | Implementada · testes de domínio aprovados |
| IMP-033 | `src/application/advanced-commands.js` | Resgate grava evento de auditoria com a mesma operação persistida. | Verificação do comando/audit log. | Implementada · testes de domínio aprovados |
| IMP-034 | `src/app.js` e `src/app/workspace-ui.js` | Medidor de meta oferece fluxo de resgate com selecção da conta de destino, valor e data. | Playwright abre e executa o fluxo. | Implementada · E2E pendente |
| IMP-035 | `src/application/advanced-commands.js` | Metas inactivas continuam a permitir recuperar fundos já acumulados; novos aportes continuam bloqueados. | Teste de resgate de meta inactiva. | Implementada · testes de domínio aprovados |
| IMP-036 | `src/app/workspace-ui.js` | Metas inactivas com saldo líquido positivo permanecem visíveis com indicação de estado e acção de resgate. | Teste de renderização. | Implementada · testes de domínio aprovados |

## L. Inteligência e relatórios

| ID | Arquivo/componente | Problema identificado e modificação | Verificação | Situação |
|---|---|---|---|---|
| IMP-037 | `src/app/workspace-ui.js` | Análise de despesas valida datas e mês de referência antes de agrupar os dados. | Teste de análise. | Implementada · testes de domínio aprovados |
| IMP-038 | `src/app/workspace-ui.js` | Métricas mensais, semanais, pequenas despesas e tendência usam soma segura em centavos. | Regressões de agregação. | Implementada · testes de domínio aprovados |
| IMP-039 | `src/app/workspace-ui.js` | Categorias analíticas são apresentadas pelos nomes do catálogo, não por identificadores internos. | Teste de categoria. | Implementada · testes de domínio aprovados |
| IMP-040 | `src/app/workspace-ui.js` | Pequenos gastos usam intervalo recente baseado no calendário local. | Teste da janela temporal. | Implementada · testes de domínio aprovados |

## A/C. Remoção de código legado e arquitectura

| ID | Arquivo/componente | Problema identificado e modificação | Verificação | Situação |
|---|---|---|---|---|
| IMP-041 | `src/styles.css` | Removidas regras antigas da gaveta lateral que já não tinha markup nem responsabilidade na navegação actual. Foram eliminados 15.369 bytes da folha. | Pesquisa de selectores e CI. | Implementada · testes de domínio aprovados |
| IMP-042 | `src/app.js` | Removidas duas consultas a `.nav-item` que já não encontravam qualquer elemento no HTML. | Inspecção de markup e CI. | Implementada · testes de domínio aprovados |
| IMP-043 | `src/app.js`, `src/app/workspace-ui.js`, `src/app/workspace-panels.js` | Imports ESM internos deixaram de usar query strings de cache, mantendo uma única identidade de módulo. | Guardrail de imports. | Implementada · testes de domínio aprovados |
| IMP-044 | `src/app.js` | Imports concorrentes do mesmo módulo de comandos foram consolidados. | Guardrail de duplicação de imports. | Implementada · testes de domínio aprovados |
| IMP-045 | `tests/architecture-guardrails.test.js` | Adicionado teste que exige resolução de todos os imports relativos em `src/`. | CI `npm test`. | Implementada · testes de domínio aprovados |
| IMP-046 | `tests/architecture-guardrails.test.js` | Adicionado teste que impede dependência de domínio em UI/infraestrutura. | CI `npm test`. | Implementada · testes de domínio aprovados |
| IMP-047 | `tests/architecture-guardrails.test.js` | Adicionado teste de grafo de imports para detectar ciclos de dependência. | CI `npm test`. | Implementada · testes de domínio aprovados |

## F/H. Persistência e integridade estrutural

| ID | Arquivo/componente | Problema identificado e modificação | Verificação | Situação |
|---|---|---|---|---|
| IMP-048 | `src/infrastructure/storage.js` | Cada registo nas colecções operacionais passa a ser verificado como objecto, não nulo e não array, antes de persistir. | Testes de validação estrutural. | Implementada · testes unitários/regressão aprovados |
| IMP-049 | `src/infrastructure/storage.js` | Identificadores presentes nas colecções têm de ser strings não vazias e únicos dentro da própria colecção. | Testes de IDs duplicados. | Implementada · testes unitários/regressão aprovados |
| IMP-050 | `src/infrastructure/storage.js` | Registos legados sem propriedade `id` continuam aceites para não bloquear importações antigas; IDs inválidos presentes são recusados. | Teste de compatibilidade legado. | Implementada · testes unitários/regressão aprovados |

## D. Compras e quantidades fraccionárias

| ID | Arquivo/componente | Problema identificado e modificação | Verificação | Situação |
|---|---|---|---|---|
| IMP-051 | `src/domain/credit/advanced-finance.js` | `createShoppingList` valida que a colecção de produtos é realmente uma lista. | Teste de estrutura. | Implementada · testes de domínio aprovados |
| IMP-052 | `src/domain/credit/advanced-finance.js` | Cada produto da lista precisa ser um objecto não nulo. | Teste de item inválido. | Implementada · testes de domínio aprovados |
| IMP-053 | `src/domain/credit/advanced-finance.js` | IDs de produtos duplicados na mesma lista são recusados. | Teste de duplicidade. | Implementada · testes de domínio aprovados |
| IMP-054 | `src/domain/credit/advanced-finance.js` | Quantidade tem de ser positiva, finita e numérica; valores inválidos deixaram de ser silenciosamente convertidos para 1. | Testes de zero, texto e NaN. | Implementada · testes de domínio aprovados |
| IMP-055 | `src/domain/credit/advanced-finance.js` | Limite superior de quantidade evita valores impraticáveis e cálculos descontrolados. | Teste de intervalo. | Implementada · testes de domínio aprovados |
| IMP-056 | `src/domain/credit/advanced-finance.js` | Quantidades fraccionárias são aceites com até três casas decimais para kg, litros e unidades equivalentes. | Teste com 1,25. | Implementada · testes de domínio aprovados |
| IMP-057 | `src/domain/credit/advanced-finance.js` | Total da linha usa `BigInt` e arredonda uma vez para centavos inteiros, evitando subtotal fraccionário. | Teste 550 centavos × 1,25 = 688 centavos. | Implementada · testes de domínio aprovados |
| IMP-058 | `src/domain/credit/advanced-finance.js` | Compra de lista não pode ser liquidada directamente numa conta do tipo crédito, evitando contornar o fluxo de compra/factura do cartão. | Teste de conta de crédito recusada. | Implementada · testes de domínio aprovados |
| IMP-059 | `src/domain/credit/advanced-finance.js` | IDs de transacção de compras de listas passaram a incluir ID da lista e do produto, evitando colisão quando listas diferentes reutilizam o mesmo ID de item. | Teste compra em duas listas com o mesmo ID de produto; valida IDs distintos. | Implementada · testes unitários/regressão aprovados |
| IMP-060 | `src/domain/operations/advanced-operations.js` | Previsão de fluxo de caixa passou a aceitar uma data de referência explícita e validada, tornando a janela histórica reproduzível e adequada a auditoria. | Teste com data de referência fixa e validação de data impossível. | Implementada · testes unitários/regressão aprovados |
| IMP-061 | `src/domain/operations/advanced-operations.js` | Histórico da previsão ignora movimentações futuras, mesmo quando marcadas como confirmadas antecipadamente. | Regressão com receitas e despesas posteriores à data de referência. | Implementada · testes unitários/regressão aprovados |
| IMP-062 | `src/domain/operations/advanced-operations.js` | Saldo inicial projectado é derivado do livro-razão até à data de referência; agregações e projecções rejeitam overflow de centavos. | Regressões para saldo futuro, pendentes e overflow inteiro seguro. | Implementada · testes unitários/regressão aprovados |
| IMP-063 | `src/domain/operations/advanced-operations.js` | Capacidade de novos parcelamentos considera pagamentos confirmados já realizados, libertando limite efectivamente pago. | Regressão: compra de 800, pagamento de 600 e novo plano de 700 num limite de 1.000. | Implementada · testes unitários/regressão aprovados |
| IMP-064 | `src/domain/operations/advanced-operations.js` | Total com juros é validado como inteiro seguro em centavos antes de gerar parcelas ou persistir o plano. | Regressão com principal e taxa que excedem a precisão segura. | Implementada · testes unitários/regressão aprovados |
| IMP-065 | `src/domain/operations/advanced-operations.js` | Plano exige descrição não vazia e identificador exclusivo, evitando planos ambíguos e colisões de parcelas. | Regressões para descrição vazia e ID repetido. | Implementada · testes unitários/regressão aprovados |

## Limites e pendências

- O workflow Playwright/CI para o código no HEAD `79f847a5ecdad5c03594340f85886c59d9638ff3` ainda não concluiu; os testes de navegador não são declarados aprovados.

- A contagem de 65 refere-se a alterações implementadas nesta tranche, não à totalidade histórica do projecto.
- 500 melhorias ainda não foram atingidas.
- O motor de retenção/arquivo efectivo de 36 meses continua pendente.
- A validação semântica completa de cada um dos 200 tipos de formulário e todas as referências cruzadas continua pendente.
- A execução E2E do fluxo de resgate permanece pendente de conclusão do workflow Playwright no HEAD mais recente.
- A validação estrutural e a colisão entre IDs de produto passaram na suíte de 138 testes do commit `eca875d1eecf7fffa28134277dbb0b2061c05df9`.
