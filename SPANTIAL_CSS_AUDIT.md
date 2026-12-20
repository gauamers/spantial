# SPANTIAL_CSS_AUDIT

## Medição da base auditada

Base: `d0541f393a65a4a3919b7d9b28b959374aa9e501`.

- Ficheiro: `src/styles.css`
- Tamanho observado: 165.468 caracteres (aproximadamente 165,5 KB em texto UTF-8).
- Linhas: 963.
- Ocorrências de `!important`: 1.574.
- Blocos `:root`: 1.
- Media queries: 63.
- Estimativa de regras simples por leitura de blocos: cerca de 1.306.
- Selectores repetidos observados incluem `.app-shell` (8), `.command-center` (8), `.command-content` (7), `.command-menu-home` (7) e regras de grelha de workspace.

A contagem de 1.574 é uma contagem de ocorrências textuais no ficheiro, não uma contagem de selectores únicos. O número antigo aproximado de 1.695 não corresponde à medição desta revisão.

## Navegação antiga

A pesquisa pelos nomes `module-drawer`, `module-nav`, `sidebar` e `side-nav` não encontrou ocorrências em `src/styles.css` na base auditada. Isso não prova ausência de referências antigas em HTML/JS nem autoriza remoções adicionais sem pesquisa transversal.

## Diagnóstico

A folha combina regras-base e várias revisões posteriores dos mesmos componentes. A repetição de selectores e a quantidade elevada de `!important` tornam a cascata difícil de prever. O risco maior é remover uma regra que hoje neutraliza outra regra concorrente, provocando regressões em formulários, modais ou dispositivos estreitos.

## Plano seguro

1. Criar inventário de selectores e regras por componente.
2. Associar cada regra aos elementos realmente renderizados.
3. Consolidar tokens e estilos-base sem mudar a ordem efectiva.
4. Migrar um componente de cada vez para camadas explícitas.
5. Remover `!important` somente depois de identificar a regra concorrente e cobrir os estados em browser.
6. Comparar screenshots e computed styles nos viewports definidos.
7. Manter as excepções restantes documentadas.

Foi acrescentado `scripts/check-css-guardrails.js`, que impede o total de ocorrências de ultrapassar a baseline auditada de 1.574, exige um único bloco `:root` e impede o reaparecimento dos selectores de navegação legada identificados. A regra é uma trava contra regressão, não uma alegação de que a dívida foi eliminada. Nenhuma declaração `!important` foi removida nesta tranche. Uma remoção em massa seria uma alteração cega e insegura.


## Inventário por ocorrência (20/12/2026)

Foi criado `SPANTIAL_IMPORTANT_INVENTORY.csv`, com **1.574 linhas de ocorrência** e os campos de ocorrência, linha, selector identificado, declaração, motivo, conflito, solução e estado de verificação. A geração preserva uma distinção essencial: o inventário é uma extracção estática, não uma auditoria causal concluída.

- Ocorrências inventariadas: 1.574.
- Declarações removidas nesta etapa: 0.
- Ocorrências com motivo original validado por reprodução: 0.
- Ocorrências com solução verificada em browser: 0.
- Estado: **inventariado, auditoria individual pendente**.

O parser não conseguiu associar automaticamente alguns casos a um selector concreto (por exemplo, declarações em contextos aninhados de `@media`). Essas linhas permanecem explicitamente marcadas como contexto indisponível em vez de receberem um selector inventado. O campo de motivo não foi preenchido por suposição. Cada linha precisa de análise da regra, cascata concorrente, estados e resultado visual antes de qualquer remoção.


## Separação física da folha (commit 10ed64b)

A folha única foi dividida em cinco folhas ordenadas, carregadas por `@import` em `src/styles.css`:

1. `src/styles/00-foundation-shell.css` — base e estrutura inicial.
2. `src/styles/10-workspace-components.css` — áreas, componentes e formulários operacionais.
3. `src/styles/20-command-navigation.css` — navegação e central de comando.
4. `src/styles/30-readability-responsive.css` — legibilidade, acessibilidade visual e adaptações responsivas.
5. `src/styles/40-modal-overrides.css` — refinamentos finais e regras específicas de modais.

A migração preservou a ordem original e o conteúdo das regras, sem reescrever a cascata. Não há `url(...)` relativas na folha original, portanto a mudança de directório não altera caminhos de recursos CSS. Contagens por segmento: 0, 45, 69, 773 e 687 ocorrências, totalizando as mesmas **1.574**. Nenhuma ocorrência foi removida.

**Estado:** separação física inicial concluída; reorganização semântica integral, consolidação de duplicações e auditoria causal individual continuam pendentes. A divisão por segmentos mantém deliberadamente os overrides históricos até haver cobertura de browser suficiente para os consolidar com segurança.
