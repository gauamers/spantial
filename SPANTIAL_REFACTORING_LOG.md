# SPANTIAL_REFACTORING_LOG

## Base e salvaguardas

- Repositório: `gauamers/spantial`, branch `main`.
- Nenhuma migração de schema persistido foi introduzida.
- Nenhuma fórmula do livro financeiro, regra de juros, regra de saldo ou invariável de crédito foi reimplementada nesta tranche.
- Os comandos de domínio existentes permanecem a autoridade para operações financeiras.

## Extracções e alterações efectivas

### REF-001 a REF-003 · Serviços transversais iniciais
- `src/app/forms/field-examples.js`: exemplos contextuais, normalização de rótulos e observação de campos dinâmicos.
- `src/app/forms/modal-page-lock.js`: bloqueio/restauração de scroll e cleanup.
- `src/app/accessibility/readability.js`: persistência do tamanho de texto e listeners A-/A+.
- Verificação: testes Node e verificação sintáctica em workflows posteriores; cenários de gesto móvel e zoom ainda não certificados.

### REF-004 · Guardrails e medição CSS
- `scripts/check-css-guardrails.js` e `npm run check:css`.
- Exige uma única raiz de tokens, bloqueia selectores de navegação antiga conhecidos e impede aumento acima da baseline de 1.574 ocorrências.
- Limite: guardrail não prova qualidade da cascata nem remove dívida técnica.

### REF-005 · Controlos nativos
- Novo `src/app/forms/native-controls.js`.
- Select/date/month deixam de ser inicializados por blocos distribuídos em `app.js`.
- O listener de fecho externo do select passou a ser delegado uma vez na raiz observada, em vez de ser registado repetidamente no documento por cada campo.
- `initialiseNativeFormControls()` devolve cleanup do MutationObserver e do listener raiz.

### REF-006 · Renderização dos módulos
- Novo `src/app/module-renderer.js`.
- `renderModuleContent(id, context)` recebe estado e agregadores por injecção explícita.
- A apresentação foi removida de `app.js`; as regras financeiras continuam nos módulos de domínio/aplicação.

### REF-007 · Notificações
- Novo `src/app/feedback/notifications.js`.
- Timers de entrada/saída ficam encapsulados no serviço; uma nova notificação cancela o ciclo anterior.

### REF-008 · Contratos de formulários
- Novo `src/app/forms/field-contracts.js`.
- Valida chaves únicas, nomes seguros, labels, tipos suportados, opções únicas e valores de campos.
- Normaliza money através do conversor de cêntimos injectado; valida números finitos, data ISO real, mês, hora, select, multiselect e checkbox.
- Compatibilidade com opções antigas inalteradas em modo de edição.
- Novos testes em `tests/field-contracts.test.js`.

### REF-009 · Controlador de formulários operacionais
- Novo `src/app/forms/workspace-form-controller.js`.
- Extrai renderização de campos, criação, edição, exclusão, cancelamento, foco, teclado, mensagens de erro, auditoria e gravação.
- Dependências de estado, persistência, contrato e renderização são injectadas.
- O diálogo de exclusão ganhou semântica acessível e ciclo de vida de listener que limpa em cancelamento, Escape e confirmação.

### REF-010 · Operações de entrada
- Novo `src/app/entry-operations.js`.
- Extrai `openForm` e `openQuickAction`.
- Os comandos de criação/pagamento/confirmação continuam injectados a partir da camada existente; não foram copiadas fórmulas financeiras para o controller.
- `app.js` passou de aproximadamente 73 KB para 62,5 KB nesta extracção.

### REF-011 · Origem das áreas e validação
- Os factories dos três catálogos de painéis preservam `sourceFile` em cada definição final.
- `scripts/report-operational-areas.js` importa o objecto composto `WORKSPACE_PANELS`, resolvendo spreads/imports em runtime, atribui ID por módulo/colecção/título e valida cada schema através do contrato partilhado.
- O relatório contabiliza 200 áreas e 1.283 campos na execução anterior validada.
- O script foi ampliado para gerar `SPANTIAL_OPERATIONAL_AREAS.json` com detalhe por área e sumário por módulo; a execução após esta ampliação está no CI mais recente e deve ser confirmada.

### REF-012 · Auditoria PostCSS
- Novo `scripts/audit-important.js`, com PostCSS.
- Extrai arquivo, linha, selector, contexto de at-rules e declaração para cada ocorrência.
- Gera `SPANTIAL_IMPORTANT_INVENTORY.csv`; os campos de motivo original, conflito e solução continuam marcados como desconhecidos até reprodução da cascata.
- Uma sintaxe inválida real foi detectada em `30-readability-responsive.css`: sequência literal `\\n` no selector `.command-content`. Foi corrigida sem alterar as declarações de estilo.
- Execução de auditoria PostCSS passou no workflow `50680082890` após essa correcção.

### REF-013 · Separação adicional de CSS
- A antiga folha de workspace foi dividida em `10-workspace-components.css`, `11-workspace-preview.css` e `12-learning-and-global-settings.css`.
- Segmentação por intervalos contíguos; os 45 `!important` da folha original mantiveram-se 40 + 0 + 5.
- Ordem sequencial dos imports preservada.

### REF-014 · Testes de área e acessibilidade
- Novo `e2e/operational-area-audit.spec.js`: tenta abrir/fechar todos os formulários compostos no projecto desktop Chromium, verificando número de campos, rótulo/controlo e IDs únicos.
- Novo `e2e/accessibility.spec.js`: axe-core com tags WCAG 2.2 AA para home, menu e modal operacional.
- Estes testes estão implementados; não são considerados aprovados até conclusão dos respectivos projectos Playwright.

## Medição de `src/app.js`

- Base da tarefa: aproximadamente 109.201 bytes.
- Após as extracções descritas: aproximadamente 62.495 bytes.
- Redução: aproximadamente 42,8%.
- Estado: modularização material, porém parcial. Navegação/tutorial, configurações globais, fluxos especializados, persistência de backup e a composição da aplicação ainda permanecem em `app.js`.

## Sem alterações intencionais

- Nenhuma regra de cálculo de saldos ou movimentos.
- Nenhuma regra de juros, facturação ou parcelamento.
- Nenhuma migração de versão de dados.
- Nenhuma remoção dos 15 módulos ou das suas colecções.
- Nenhuma remoção cega de `!important`.


### REF-015 · Correcção do scrim central e remoção fundamentada de duas declarações
- O botão `#nav-scrim` estava a herdar duas restrições `!important` do estilo legado: `visibility:hidden` e `pointer-events:none`.
- Essas declarações impediam o clique fora de fechar a central de comando, ainda que o ancestral `.command-layer` estivesse visível.
- Removidas as duas declarações da regra-base. O estado do ancestral controla a camada central; o estado legado `body.module-menu-open` conserva o override explícito.
- O total passou de 1.574 para 1.572. A baseline de `check-css-guardrails.js` foi actualizada de forma explícita.
- A confirmação em E2E do clique fora está pendente no workflow do commit seguinte; não será marcada como verificada antes disso.
- Auditoria PostCSS enriquecida: ordem de imports e peers exactos de selector/propriedade/contexto passam a constar do CSV.


### REF-016 · Controlador de acções de workspace
- Novo `src/app/workspace-action-controller.js`.
- Extrai o binding dos botões operacionais e mantém rollover de compromissos, encargos de cartão, recorrências e activação de cartões nos serviços de domínio/aplicação injectados.
- A passagem de estado para a composição é explícita; a ordem de inicialização é posterior ao controlador de formulários.

### REF-017 · Renderer de perfil global
- Novo `src/app/settings/global-settings-renderer.js`.
- Catálogos de emprego e disciplina são recebidos por injecção; nenhum acesso directo a constantes do ponto de composição é necessário.

### REF-018 · Importação e recuperação de backup
- Novo `src/app/backup/import-controller.js`.
- Extrai a leitura JSON, restauração de backups com schema versionado, preview/validação de formatos legados, cópia de recuperação, alteração de estado, desbloqueio e navegação para Administração.
- Adaptadores de estado, armazenamento e notificações são injectados.
- A extracção foi revista após uma primeira tentativa de corte inseguro; a versão preserva toda a inicialização de `app.js`.

### REF-019 · Layout responsivo e acessibilidade dos diálogos
- O fundo clicável do menu central foi elevado acima do pseudo-elemento de escurecimento; duas declarações base `!important` foram removidas e registadas.
- `#command-layer` e o painel usam `box-sizing:border-box` e limites de viewport sem novas declarações `!important`.
- Checklists extensas usam scroll interno com altura limitada para manter o botão de envio acessível.
- O teste de checklists verifica acesso ao último item e scroll interno, não exige que 30 opções estejam simultaneamente visíveis.
- O teste de espaçamento verifica `row-gap`/`column-gap`, não distâncias verticais entre células de alturas diferentes.
- Teste de restauração de scroll passa a medir a posição após o botão ser colocado em vista pelo locator.
- O teste de overflow consulta `overflowY`, e o teste do checkbox aceita layout flex ou grid com geometria preservada.
- Estes ajustes de E2E são considerados correções de expectativa quando não alteram o critério funcional; aprovação depende da execução Playwright.

### REF-020 · Inventário por área robustecido
- `scripts/report-operational-areas.js` agora identifica componentes concretos a partir dos tipos de campos, dependências de renderização/formulário/validação/storage, caminho de estado, trilho de auditoria, achados, correcções e testes.
- Definições malformadas (lista de campos não-array, campo não-objecto, opções não-pares) são registadas em vez de interromper a geração.
- O resultado continua classificado como inventário estrutural/schema válido, e não como aprovação comportamental de CRUD.


### REF-021 · Contrato responsivo de diálogos e popovers
- Diálogos de registo e formulários operacionais passam a usar a altura útil do viewport com área interna rolável.
- A grelha do workspace adapta o número de colunas à largura disponível; a área de campos encolhe e rola, mantendo cabeçalho e botão de envio acessíveis.
- Calendário de data, calendário de mês e menu de select usam `createViewportPopover`: o popup é temporariamente portado para `document.body`, posicionado relativamente ao `visualViewport` e reposicionado com resize/scroll/zoom.
- O popup fecha ao clicar fora ou premir Escape, e regressa à posição original ao fechar; não altera os valores nem as regras de persistência.
- Os formulários rápidos e legacy recebem um wrapper `.dialog-form-fields` para limitar a altura do conteúdo.
- O campo de checkbox individual passa a usar duas colunas explícitas para manter controlo e legenda alinhados.
- Foram acrescentados testes E2E para cinco viewports/escala de texto, select/calendário dentro dos limites do ecrã e geometria da checkbox.
- Um erro de inicialização do month picker foi corrigido antes da validação: o popup começa `hidden` antes de instanciar o controlador.
- O total CSS passou de 1.572 para 1.571 `!important`; o guardrail é agora alinhado com esta contagem verificada.
