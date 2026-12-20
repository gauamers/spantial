# SPANTIAL_TEST_REPORT

## Verificações Node e estáticas

Na verificação do commit `7cc349e4babe801b724c9630936f40cc7aa60a8c`, workflow `50681606202`:
- **162 testes**.
- **162 aprovados**.
- **0 falhas**.

No mesmo snapshot, o CI principal executou e passou por:
- instalação de Chromium, Firefox e WebKit;
- `npm test`;
- `npm run check` (sintaxe, ciclos estáticos e guardrails CSS);
- `npm run audit:important` (PostCSS parse + geração de CSV);
- `npm run audit:areas` (inventário runtime dos painéis e schemas).

No commit `de558c7f69fb4d84e0a614e47d7540a3a54874f0`, a execução CI confirmou o sucesso de `audit:important` e `audit:areas`. A folha responsiva foi corrigida após o parser identificar uma sequência literal `\\n` dentro da regra `.command-content`.

O guardrail CSS observou 8 folhas CSS, uma raiz `:root`, nenhuma referência aos selectores legados conhecidos e 1.574 declarações `!important`. A quantidade permaneceu inalterada.

## Playwright e motores

A configuração tem quatro projectos:
- desktop Chromium;
- mobile Chromium;
- desktop Firefox;
- desktop WebKit.

Os três motores são instalados no CI. Instalar um browser não equivale a aprová-lo.

Um resultado anterior no commit `a7a21f226f1ea135850b15ec8e48728ff38382df` terminou com **81 aprovados e 47 reprovados** na matriz. Falhas cobriram menu, dimensões/rolagem, modais, checkbox/rótulos e locators de algumas áreas. O resultado é mantido como evidência de regressão, não como aprovação.

Os workflows posteriores a `de558c7` passaram as etapas Node, syntax, imports, CSS, PostCSS e inventário antes de entrar no passo Playwright. A execução E2E não estava concluída no momento da última actualização deste relatório; por isso Chromium, Firefox e WebKit permanecem **não aprovados** até a conclusão dos novos runs.

## Auditoria WCAG 2.2 AA

Foi adicionado `@axe-core/playwright` e `e2e/accessibility.spec.js`, com scans para home, menu de comando e modal operacional, em todos os projectos configurados. Os testes anexam os resultados axe como JSON.

Estado: teste automatizado implementado; resultado depende do Playwright. Mesmo com axe sem violações, continuam obrigatórios os testes manuais de leitor de ecrã, ordem/foco em jornadas complexas, zoom/reflow, redução de movimento e mensagens dinâmicas. Conformidade WCAG integral **não declarada**.

## Cobertura de áreas

`e2e/operational-area-audit.spec.js` exercita a abertura e o encerramento de todos os formulários expandidos no desktop Chromium e verifica o número de campos, presença de rótulo/controlo e IDs únicos. Não executa a criação de registos de teste em todas as 200 áreas nem substitui os testes de persistência específicos.

## Regressão financeira

Os testes Node de domínio/aplicação passaram no snapshot de 156 testes. Nesta tranche não foram modificadas fórmulas de saldo, transferência, cartão, parcelamento ou juros. A validação final ponta a ponta de backup/restauro, recorrências e todos os cruzamentos entre áreas ainda está pendente; a suite actual não autoriza uma afirmação de regressão financeira integralmente concluída.

## Limites

- Sem leitor de ecrã real, não existe certificação manual de tecnologia assistiva.
- Os testes Playwright multi-browser ainda não têm conclusão aprovada no snapshot mais recente.
- O inventário `!important` tem localização exacta; motivo/conflito/solução por ocorrência continuam pendentes.
- O inventário de área estático não é uma auditoria comportamental completa de cada CRUD.


## Execução mais recente de teste
- Verificação de código para `7cc349e4`: **162/162 Node tests**, syntax check, 56 ficheiros/103 arestas/0 ciclos e guardrails CSS aprovados.
- `npm run audit:important` e `npm run audit:areas` também passaram no job principal antes do E2E nesse snapshot.
- O commit `78453d5` remove duas declarações com conflito causal identificado; a primeira execução da verificação falhou apenas porque a baseline ainda esperava 1.574. A baseline foi alinhada para 1.572 no commit seguinte.
- Pages deployment: sucesso em `7cc349e`; execução do commit posterior ainda em curso.
- A suite E2E e os scans axe do snapshot actual ainda não foram concluídos. Os resultados de uma execução anterior (SHA `a7a21f2`) tiveram 81 aprovados e 47 reprovados; não constituem aprovação dos motores.


## Verificação estática posterior
No commit `b0b4c8f5db2ca2c9684be3de912762028560577e`, workflow de verificação `50683161430`:
- **162 testes Node aprovados**, **0 falhas**.
- Imports estáticos: **56 ficheiros**, **103 arestas**, **0 ciclos**.
- CSS guardrails: **8 ficheiros**, **1.572 declarações `!important`**, uma raiz `:root`, sem selectores antigos conhecidos.
- A verificação de código concluiu com sucesso.

No workflow principal do mesmo commit, as etapas de instalação dos três motores, testes Node, checks estáticos e auditorias PostCSS/áreas passaram antes do passo Playwright. Esse passo continuava em execução no último registo consultado. O novo commit de robustez do inventário também tem workflows em fila. Não declarar aprovação E2E, Firefox, WebKit ou axe até as respectivas execuções terminarem.

## Evidência de Playwright mais antiga
O snapshot `a7a21f2` falhou 47 dos 128 resultados da matriz. Foram identificados problemas de menu/overlay, layout de checklist e dimensões/scroll, além de expectativas de teste incorrectas sobre serialização de overflow, tipo de layout da checkbox e medição de gaps/scroll antes do locator colocar o botão em vista. Os testes foram corrigidos e o CSS recebeu alterações específicas; a eficácia dessas correções depende do novo run.


## Incidente de inicialização reportado em dispositivo móvel
- Evidência fornecida: shell HTML e cabeçalho estáticos visíveis, mas `#view` vazio e botões sem resposta. Isto indica falha anterior à inicialização efectiva do módulo JavaScript; não demonstra, por si só, eliminação dos dados locais.
- Correcção preventiva de cache: query strings de CSS e JS actualizadas para `spantial-runtime-20261220-r4`, invalidando recursos antigos potencialmente retidos pelo navegador.
- Novo teste E2E `initial overview renders before any navigation and the static controls respond`: exige painel inicial, primeiro cartão operacional, abertura/fecho do menu, controlo A+ e ausência de `pageerror`.
- A causa exacta do runtime só será considerada identificada após a execução do teste e captura de erros. Não limpar armazenamento local durante o diagnóstico.
