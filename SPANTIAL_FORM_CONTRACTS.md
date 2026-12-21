# SPANTIAL_FORM_CONTRACTS

## Definição do schema

Um campo operacional requer:
- `key` única e segura;
- `label` não vazia;
- tipo suportado;
- `required` booleano quando fornecido;
- opções válidas e únicas para select de escolha única;
- limites e defaults somente quando aplicáveis ao tipo.

Tipos aceites: `text`, `textarea`, `money`, `number`, `date`, `month`, `time`, `select`, `multiselect`, `checkbox`, `category`, `email`, `tel` e `url`.

## Normalização

- Money é convertido pelo `toCents` do domínio/aplicação; não usar ponto flutuante para persistir valores monetários.
- Number admite zero e negativos, desde que os limites declarados permitam.
- Campo numérico vazio torna-se `null`; money opcional vazio mantém zero cêntimos segundo o comportamento anterior.
- Datas são verificadas como datas ISO de calendário, não apenas por expressão regular.
- Month e time usam formatos validados.
- Select e multiselect restringem novos valores às opções declaradas, mas permitem editar sem alteração uma opção legada não presente no catálogo actual.
- Checkbox conserva `false` como valor válido.

## Envio e persistência

`workspace-form-controller.js`:
1. Resolve o painel e registo em edição.
2. Valida o schema.
3. Normaliza cada valor com `normalizeFormData`.
4. Cria/actualiza um registo preservando `createdAt` e gerando `updatedAt`.
5. Anexa evento de auditoria.
6. Grava pelo mecanismo existente.
7. Mantém mensagem de erro no formulário quando validação/gravação falha.

Cancelamento distingue formulário limpo de formulário alterado. Escape/fecho activa confirmação de descarte; o foco regressa ao elemento invocador. Exclusão exige confirmação e também gera auditoria.

## Limites

Este contrato aplica-se ao workspace genérico. Formulários de operações especiais (por exemplo, movimentos, pagamentos de cartão, transferências e inventário) conservam validações dos respectivos comandos. A auditoria não converte essas regras em validações genéricas.

## Testes

`tests/field-contracts.test.js` cobre schema, options, money, number, date/month/time, legacy select, multiselect e normalização. `scripts/report-operational-areas.js` valida cada schema composto contra este contrato durante o inventário.
