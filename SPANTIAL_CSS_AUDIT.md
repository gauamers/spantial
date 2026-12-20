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
