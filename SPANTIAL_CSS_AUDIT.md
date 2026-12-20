# SPANTIAL_CSS_AUDIT

## Baseline actual

Medição no código de `main` após a separação física e a correcção sintáctica:

- Folhas CSS de conteúdo: 7, mais o ponto de entrada `src/styles.css`.
- Bytes somados dos 8 ficheiros: **165.949**.
- Ocorrências `!important`: **1.574**.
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
| `src/styles/20-command-navigation.css` | 31.013 | 50 | 69 | 5 |
| `src/styles/30-readability-responsive.css` | 48.132 | 210 | 773 | 16 |
| `src/styles/40-modal-overrides.css` | 31.885 | 457 | 687 | 8 |
| `src/styles.css` (imports) | 482 | 9 | 0 | 0 |
| **Total** | **165.949** | | **1.574** | **63** |

## Divisão sem alteração da cascata

O ponto de entrada importa as folhas na sequência 00, 10, 11, 12, 20, 30, 40. Os cortes 10/11/12 preservaram exactamente os segmentos contíguos do conteúdo antigo. Não houve consolidação de duplicações nem alteração de valores. Essa separação melhora a localização, mas não satisfaz por si só a reorganização integral.

## Auditoria por ocorrência

Foi acrescentado `scripts/audit-important.js`, com PostCSS. O gerador percorre cada declaração marcada como `important` em todos os CSS sob `src/` e produz `SPANTIAL_IMPORTANT_INVENTORY.csv` com:

- número da ocorrência;
- arquivo e linha;
- selector;
- contexto de `@media`/outras at-rules;
- nome e valor da declaração;
- campos separados para motivo original, conflito, solução e estado de verificação.

A auditoria PostCSS passou no workflow `50680082890`, após ser reparada uma sintaxe CSS real em `src/styles/30-readability-responsive.css:90`. O defeito era uma sequência textual literal `\\n` dentro da regra `.command-content`, em vez de uma quebra de linha real. A reparação não modificou nenhuma declaração de estilo.

**Limite fundamental:** a geração da tabela é inventário automatizado e localização individual; não demonstra o motivo histórico nem a causa de cascata de cada declaração. Os campos de motivo/conflito/solução permanecem pendentes até reprodução e revisão causal. A quantidade não baixou: **1.574 declarações permanecem**. Nenhuma remoção foi aprovada apenas por heurística.

## Concentração observada

As folhas responsiva e de modais concentram 1.460 das 1.574 declarações (773 + 687). Estas folhas devem ser priorizadas na revisão causal por componente, viewport e estado. A contagem não permite concluir que cada ocorrência seja desnecessária ou redundante.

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
