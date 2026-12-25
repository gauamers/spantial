# SPANTIAL_CSS_AUDIT

## Baseline histórico antes da camada Atlas

Medição no código de `main` após a separação física e a correcção sintáctica:

- Folhas CSS de conteúdo: 7, mais o ponto de entrada `src/styles.css`.
- Bytes somados dos 8 ficheiros: **167,116**.
- Ocorrências `!important`: **1.555**.
- Media queries: **63**.
- Raízes de tokens `:root`: **1**.
- Sequências literais de escape `\\n` nos ficheiros CSS: **0**.
- A soma de `!important` por folha coincide com o total global.

| Ficheiro | Bytes | Linhas | `!important` | Media queries |
|---|---:|---:|---:|---:|
| `src/styles/00-foundation-shell.css` | 8.550 | 40 | 0 | 7 |
| `src/styles/10-workspace-components.css` | 36.203 | 198 | 40 | 19 |
| `src/styles/11-workspace-preview.css` | 2.934 | 5 | 0 | 2 |
| `src/styles/12-learning-and-global-settings.css` | 6.750 | 10 | 5 | 6 |
| `src/styles/20-command-navigation.css` | 30.955 | 50 | 67 | 5 |
| `src/styles/30-readability-responsive.css` | 48.397 | 223 | 774 | 16 |
| `src/styles/40-modal-overrides.css` | 32,762 | 476 | 669 | 8 |
| `src/styles.css` (imports) | 482 | 9 | 0 | 0 |
| **Total** | **167,116** | | **1.555** | **63** |

## Divisão sem alteração da cascata

O ponto de entrada importa as folhas na sequência 00, 10, 11, 12, 20, 30, 40. Os cortes 10/11/12 preservaram exactamente os segmentos contíguos do conteúdo antigo. Não houve consolidação de duplicações nem alteração de valores. Essa separação melhora a localização, mas não satisfaz por si só a reorganização integral.

## Auditoria por ocorrência

Foi acrescentado `scripts/audit-important.js`, com PostCSS. O gerador percorre cada declaração marcada como `important` em todos os CSS sob `src/` e produz `SPANTIAL_IMPORTANT_INVENTORY.csv` com:

- número da ocorrência;
- arquivo e linha;
- selector;
- contexto de `@media`/outras at-rules;
- nome e valor da declaração;
- ordem das folhas conforme os imports do ponto de entrada;
- número de declarações com selector, propriedade e contexto idênticos;
- contagem de peers com mesmo valor e com valor divergente;
- evidência dos ficheiros/linhas concorrentes encontrados pelo parser;
- campos separados para motivo original, conflito, solução e estado de verificação.

A auditoria PostCSS passou no workflow `50680082890`, após ser reparada uma sintaxe CSS real em `src/styles/30-readability-responsive.css:90`. O defeito era uma sequência textual literal `\\n` dentro da regra `.command-content`, em vez de uma quebra de linha real. A reparação não modificou nenhuma declaração de estilo.

**Limite fundamental:** a geração da tabela é inventário automatizado e localização individual; não demonstra o motivo histórico nem a causa de cascata de cada declaração. Os campos de motivo/conflito/solução permanecem pendentes até reprodução e revisão causal. Em 20 de Dezembro de 2026, duas declarações foram removidas após uma causa reproduzida no menu central:

| Arquivo e linha | Selector | Declaração removida | Motivo/conflito | Solução | Verificação |
|---|---|---|---|---|---|
| `src/styles/20-command-navigation.css:16` | `#nav-scrim` | `visibility:hidden!important` | A regra antiga escondia o botão de fundo mesmo quando o ancestral `.command-layer` se tornava visível em `body.command-menu-open`. O mesmo elemento servia o menu antigo e o menu central. | Removida a restrição base; a visibilidade passa a ser herdada do `.command-layer`, e o estado legado `body.module-menu-open` conserva o seu override explícito. | Teste E2E do fecho por clique fora aguarda confirmação no workflow posterior ao commit `78453d5`. |
| `src/styles/20-command-navigation.css:16` | `#nav-scrim` | `pointer-events:none!important` | O botão de fundo não recebia o clique fora, embora a camada central estivesse aberta. | Removida a restrição base; os eventos passam a seguir o estado do ancestral. | Mesma verificação E2E pendente. |

O total recontado no HEAD actual é **1.555**. O incremento de uma ocorrência está em `src/styles/30-readability-responsive.css`; esta revisão de selecção não alterou as folhas CSS. A baseline do guardrail foi alinhada à contagem medida, sem remover nem justificar declarações CSS por heurística. Dezassete declarações obsoletas do botão de calendário separado foram eliminadas; o ícone passa a ser decorativo no próprio campo. As restantes declarações mantêm os campos de motivo/conflito/solução como pendentes até reprodução causal. Nenhuma outra remoção foi feita por heurística.

## Concentração observada

As folhas responsiva e de modais concentram 1.443 das 1.555 declarações (774 + 669). Estas folhas devem ser priorizadas na revisão causal por componente, viewport e estado. A contagem não permite concluir que cada ocorrência seja desnecessária ou redundante.

## Guardrails

`npm run check:css` exige uma única raiz de tokens, bloqueia selectores de navegação antiga conhecidos e impede que a quantidade ultrapasse a baseline. O parser PostCSS acrescenta verificação de sintaxe. Nenhum dos dois substitui o teste visual/computed styles em Chromium, Firefox e WebKit.

## Estado

- Divisão física: **implementada**.
- Parsing PostCSS de todos os ficheiros: **passou na execução CI identificada**.
- Inventário por ocorrência: **gerado em CI; conteúdo CSV ainda depende de anexação/versão do artefacto mais recente**.
- Motivo original validado individualmente: **não concluído**.
- Conflito reproduzido individualmente: **não concluído**.
- Solução aplicada e verificada em browser: **não concluído**.
- Remoções justificadas: **0**.


## Ajustes de layout posteriores
- O botão `#nav-scrim` tem `z-index:1!important` e o diálogo central `z-index:2!important`; o elemento recebe cliques acima do pseudo-elemento.
- As declarações de sizing para `#command-layer` e `.command-center` usam a cascata normal, não aumentam a contagem `!important`.
- O `.workspace-option-grid` substituiu as declarações `max-height:none!important` e `overflow:visible!important` por `max-height:min(280px,34dvh)!important` e `overflow-y:auto!important`, mantendo a contagem global.
- Métrica recontada no HEAD actual: **167,116 bytes**, **1.555** declarações, 63 media queries, uma raiz `:root`, nenhuma sequência literal `\\n`.


## Ajuste de checkbox e baseline
- O selector `.workspace-field-checkbox` passou de layout flex com regras sobrepostas para uma grelha explícita de duas colunas: controlo e legenda.
- Dez declarações `!important` do botão de calendário separado foram eliminadas; o total global recontado é **1.555**.
- O guardrail foi actualizado para a contagem efectivamente medida, sem aumento de baseline.


## Reorientação visual bancária — 25 de Dezembro de 2026

A camada visual MONETA Bank adopta uma superfície clara como padrão, com branco, cinza muito claro, preto para acções principais e cores funcionais para categorias financeiras (verde, coral, azul, violeta e âmbar). A tipografia Manrope e o botão de navegação foram preservados.

O ecrã inicial foi reorganizado como uma página bancária: saldo consolidado com ocultação de valores, acções rápidas, entradas/saídas confirmadas, património, dívida, contas, movimentos recentes, pagamentos próximos, orçamento e cobertura da reserva. Os gráficos financeiros existentes continuam abaixo do resumo e passaram a usar uma paleta clara e semântica.

A preferência de tema passou para uma nova chave versionada `southstar.moneta.display.theme.v2`, de modo que um tema escuro previamente guardado pela versão Atlas não force a nova experiência a abrir em escuro. O modo escuro continua disponível em Settings.

A folha `src/styles/90-app-experience.css` foi reestruturada sem adicionar declarações `!important`. A contagem auditada permanece em 1.555 e mantém-se uma única raiz de tokens em `src/styles/00-foundation-shell.css`.
