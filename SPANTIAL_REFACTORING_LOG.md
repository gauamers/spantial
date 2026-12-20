# SPANTIAL_REFACTORING_LOG

## Base

- Auditoria iniciada sobre `main` em `d0541f393a65a4a3919b7d9b28b959374aa9e501`.
- Nenhuma alteração de esquema persistido nesta tranche.
- Nenhuma regra financeira foi alterada nesta tranche.

## Extracções realizadas

### REF-001 · Exemplos de campos
- Ficheiro novo: `src/app/forms/field-examples.js`.
- Origem: lógica de placeholders que estava embutida em `src/app.js`.
- Alteração: normalização Unicode, selecção semântica do exemplo, aplicação aos campos dinâmicos e observador de mutações ficaram numa unidade própria.
- Verificação: testes unitários para rótulos, tipos de input, números, acentos e fallback.

### REF-002 · Bloqueio de scroll dos modais
- Ficheiro novo: `src/app/forms/modal-page-lock.js`.
- Origem: gestão de bloqueio de página embutida em `src/app.js`.
- Alteração: snapshot dos estilos inline, bloqueio de scroll, restauração da posição e função explícita de limpeza do MutationObserver.
- Verificação: sintaxe no workflow; testes reais de browser ainda necessários para gestos Android/iOS e modais aninhados.

### REF-003 · Controlos de legibilidade
- Ficheiro novo: `src/app/accessibility/readability.js`.
- Origem: estado, persistência e listeners A-/A+ em `src/app.js`.
- Alteração: preferência, actualização de atributos acessíveis e listeners com função de cleanup encapsulados.
- Verificação: sintaxe no workflow; teste E2E de persistência e limites ainda necessário.

### REF-004 · Composição
- Ficheiro alterado: `src/app.js`.
- Alteração: passou a importar os três serviços acima e a inicializá-los; removida a implementação inline duplicada.
- Limite: o ficheiro continua grande e não é considerado refactor concluído.

## Riscos controlados

- Não foram alterados os contratos do livro financeiro.
- Não foram removidos módulos nem colecções.
- Não houve migração de dados.
- Não foram removidas regras CSS nesta tranche.

### REF-005 · Protecção contra regressão CSS
- Ficheiro novo: `scripts/check-css-guardrails.js`.
- Ficheiros alterados: `package.json` e `scripts/check-syntax.js`.
- Alteração: o comando `npm run check` passa a validar sintaxe também em `scripts/` e executa uma trava CSS que impede aumentar as 1.574 ocorrências auditadas de `!important`, exige um bloco `:root` e bloqueia os selectores antigos conhecidos.
- Limite: a trava impede regressão; não substitui a consolidação gradual da cascata.


### REF-006 · Inventário individual de declarações CSS
- Ficheiro novo: `SPANTIAL_IMPORTANT_INVENTORY.csv`.
- Resultado: 1.574 ocorrências registadas com linha, selector quando identificável e declaração.
- Limite: motivo original, conflito, solução e verificação continuam pendentes de análise individual; estes campos estão marcados como não determinados, não presumidos.

### REF-007 · Separação física do CSS
- Ficheiros novos: cinco folhas em `src/styles/`.
- Ficheiro alterado: `src/styles.css`, agora ponto de entrada por imports ordenados.
- Alteração: conteúdo original repartido por segmentos contíguos, mantendo a ordem de cascata. Contagem global manteve-se em 1.574 ocorrências.
- Limite: é uma primeira separação estrutural, não uma consolidação semântica completa; duplicações e overrides continuam a exigir revisão por componente e validação visual.

### REF-008 · Grafo de imports
- Ficheiro novo: `scripts/check-import-cycles.js`.
- Ficheiro alterado: `package.json`, adicionando `npm run check:imports` ao comando `npm run check`.
- Estado: detector estático de imports/re-exports relativos implementado; resultado da execução CI ainda deve ser confirmado. Não cobre dependências dinâmicas nem acoplamento por estado global.

### REF-009 · Matriz Playwright
- Ficheiros alterados: `.github/workflows/ci.yml` e `playwright.config.js`.
- Alteração: adicionados projectos desktop Firefox e WebKit; instalação CI expandida para Chromium, Firefox e WebKit.
- Estado: configuração implementada; execução dos três motores ainda não confirmada.
- Evidência anterior Chromium: workflow `50671099142` falhou com 39 testes aprovados e 25 reprovados. Os erros foram registados em `SPANTIAL_TEST_REPORT.md`; não foram ocultados nem convertidos em aprovação.
