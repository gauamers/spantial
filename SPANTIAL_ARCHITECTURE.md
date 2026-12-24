# SPANTIAL_ARCHITECTURE

## Estado da reengenharia

- Repositório: `gauamers/spantial`
- Branch: `main`
- Snapshot documental: aacbf3feb4cc17b8405afcb73801ecd376951ad2
- Registo de navegação: **15 módulos**, verificados por `assertModuleRegistry()`.
- Inventário expandido observado na execução CI anterior: **200 áreas operacionais, 200 formulários e 1.283 campos**.
- Persistência: estado financeiro canónico em armazenamento local, com migrações, backup e recuperação.
- Nenhuma alteração de esquema persistido ou fórmula do livro financeiro foi introduzida nesta tranche.

## Fronteiras de responsabilidade implementadas

| Camada | Responsabilidade |
|---|---|
| `src/app.js` | composição da aplicação, estado visual, navegação, renderização final e ligação de serviços |
| `src/app/module-renderer.js` | apresentação do conteúdo dos módulos, recebendo um contexto explícito |
| `src/app/entry-operations.js` | diálogos de criação de registos-base e operações rápidas, com comandos injectados |
| `src/app/forms/workspace-form-controller.js` | abrir, criar, editar, excluir, cancelar, foco e ciclo de vida de formulários operacionais |
| `src/app/forms/field-contracts.js` | validação de esquemas, normalização e validação de valores |
| `src/app/forms/field-catalogs.js` | catálogos partilhados de unidades e selecções numéricas limitadas |
| `src/app/forms/native-controls.js` | enhancers de select, date e month, com dismiss delegado e cleanup |
| `src/app/feedback/notifications.js` | criação de notificações e ciclo de vida de timers |
| `src/app/accessibility/readability.js` | preferência de legibilidade e controlos A-/A+ |
| `src/app/forms/field-examples.js` | exemplos contextuais em campos dinâmicos |
| `src/app/forms/modal-page-lock.js` | bloqueio e restauração de scroll em modais |
| `src/app/workspace-ui.js` | resolução e renderização partilhada de painéis operacionais |
| `src/application/` | coordenação de casos de uso e comandos |
| `src/domain/` | invariantes e regras financeiras |
| `src/infrastructure/storage.js` | leitura, gravação, validação, migração e persistência |

Além dos serviços já listados, a composição também utiliza:
- `src/app/workspace-action-controller.js`: binding de acções de área, pagamentos, recorrências e alterações de cartões, com comandos injectados;
- `src/app/settings/global-settings-renderer.js`: apresentação do perfil e preferências globais a partir de catálogos injectados;
- `src/app/backup/import-controller.js`: importação de backup versionado e legado através de adaptadores de estado, storage, validação e renderização.

## Modularização de `app.js`

O ponto de composição passou de cerca de **109.201 bytes** na medição inicial desta tarefa para cerca de **55.097 bytes** após as extracções mais recentes, uma redução aproximada de **49,5%**. A redução não é o critério de qualidade por si só: os serviços extraídos recebem dependências explicitamente, e os comandos financeiros continuam na camada de aplicação/domínio.

O ficheiro ainda concentra navegação/centro de aprendizagem, configurações globais, importação de backup, fluxos especializados (inventário, medição, reconciliação, parcelas, forecast) e a composição final. Portanto, a modularização de `app.js` continua **parcial**, não concluída.

## Módulos operacionais

Os 15 identificadores continuam registados em `src/app/module-registry.js`. A apresentação de 12 módulos tem ramificação própria em `module-renderer.js); `cashflow`, `income-work` e `budget` continuam a usar a apresentação genérica baseada em descritores. Todos partilham o catálogo de painéis, o renderer de workspace, o contrato de formulários e o armazenamento. Isso oferece consistência, mas ainda não constitui 15 bounded contexts independentes. Ver `SPANTIAL_MODULE_AUDIT.md`.

## Integração analítica e circulação dos dados

- `selectFinancialProfileLedger` é a fronteira comum do livro: snapshots e previsões usam apenas contas e movimentos compatíveis com a moeda activa; transferências para contas de outra moeda ficam fora dos cálculos.
- O snapshot verifica referências cruzadas entre movimentos, contas, fontes de renda, ocorrências, compromissos, recorrências, assinaturas, contas domésticas, cartões, metas, projectos, bens e produtos de stock.
- A inteligência financeira expõe erros e avisos de integridade e transforma erros estruturais em alertas visíveis, em vez de deixar relações quebradas passarem silenciosamente.
- Envelopes de orçamento derivam o gasto realizado do livro confirmado; o valor manual `spentCents` não substitui a evidência contabilística.
- Alvos do módulo Vault alimentam a análise conjunta de reservas. A cobertura de emergência usa custos essenciais declarados ou inferidos explicitamente de metas com meses de cobertura, nunca a despesa total como substituto automático.
- Quando uma conta doméstica futura tem valor conhecido, a previsão substitui a média histórica de pagamentos de contas domésticas pelo valor agendado, evitando somar os dois.
- Movimentos cancelados deixam de suprimir ocorrências de renda recorrente.
- A aplicação, os formulários rápidos e os controlos de recorrência usam a mesma data local de referência, evitando divergências perto da meia-noite UTC.

## Invariantes financeiros preservados

1. Transferências internas não são classificadas como receita ou despesa.
2. Previsões de entrada não são saldo confirmado.
3. Pagamentos de cartão não recriam as compras já lançadas.
4. Confirmações repetidas de rendimentos ou compromissos são bloqueadas.
5. A camada de analytics deriva snapshots sem criar movimentos confirmados.
6. Migrações mantêm campos e conteúdo de origem que não reconhecem.

As extracções desta tranche não reimplementaram nem alteraram estas fórmulas; a camada visual delega nos comandos existentes.

## Dependências

O comando `npm run check` executa verificação sintáctica, análise estática de ciclos de imports relativos e guardrails CSS. A verificação estática anterior encontrou **0 ciclos** no grafo de imports analisado. O escopo não inclui dependências de estado global, callbacks, listeners, DOM ou imports dinâmicos calculados; esses acoplamentos exigem revisão separada.

## CSS

A folha foi dividida em sete folhas de conteúdo, mais o ponto de entrada `src/styles.css`. A divisão preserva a ordem original de importação. O total medido permanece em 1.555 ocorrências `!important`; não houve remoção em massa. Ver `SPANTIAL_CSS_AUDIT.md` e o inventário PostCSS gerado no CI.

## Estado

A arquitetura é mais modular e tem contratos executáveis, mas a conclusão integral ainda depende da auditoria causal das declarações CSS, da refatoração interna individual dos 15 módulos, de testes E2E aprovados nos quatro projectos Playwright, da validação WCAG manual e da regressão financeira abrangente.
