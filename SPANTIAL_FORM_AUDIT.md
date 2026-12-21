# SPANTIAL_FORM_AUDIT

## Inventário expandido

A contagem final não é derivada de chamadas literais a `PANEL()`. O script importa `WORKSPACE_PANELS` depois de resolver os módulos e spreads, e percorre o objecto composto em runtime.

Resultado anterior confirmado no CI:
- Módulos registados: **15**.
- Áreas finais: **200**.
- Áreas com formulário: **200**.
- Campos: **1.283**.
- Colecções partilhadas por áreas distintas: **0** no snapshot reportado.
- Ficheiros-fonte preservados nos factories: `workspace-panels.js`, `expanded-workspace-panels.js` e `extended-workspace-panels.js`.

O ID canónico é formado por módulo, colecção e slug do título; quando a chave-base se repete, o gerador acrescenta sufixo ordinal. Cada área inclui nome, módulo, factory, colecção, tipos de campo, definições de campo, dependências, estado, problemas, correcções e testes.

O gerador foi ampliado para criar `SPANTIAL_OPERATIONAL_AREAS.json`, contendo as áreas expandidas e um resumo por módulo. Após a última alteração, o relatório também executa `validateFieldDefinitions()` para cada formulário; a confirmação dessa versão é o workflow CI posterior ao commit `aacbf3f`.

## Contrato partilhado

Em `src/app/forms/field-contracts.js`:
- chaves de campo obrigatórias, únicas e seguras;
- labels não vazias;
- tipos suportados e tipos booleanos coerentes;
- opções de select de escolha única com valores e labels, sem duplicados;
- normalização específica de checkbox, multiselect, select, money, number, date, month, time e texto;
- números finitos, datas de calendário válidas, meses e horas no formato aceite;
- limites `min`/`max` quando declarados;
- campos obrigatórios com mensagens contextualizadas;
- compatibilidade de opções legadas inalteradas em edição.

A conversão monetária não é reimplementada: `toCents` é injectado pelo ponto de composição. Um campo monetário opcional vazio mantém o valor de zero cêntimos; campo monetário obrigatório mantém a exigência de valor positivo, como no fluxo anterior.

## Controlador operacional

`src/app/forms/workspace-form-controller.js` concentra:
- resolução de formulário e registo existente;
- renderização dos campos;
- criação e edição;
- comparação de estado inicial e confirmação de descarte;
- validação e normalização;
- gravação e auditoria;
- exclusão confirmada;
- foco de retorno, Escape e contenção de foco no diálogo.

As dependências de estado, persistência, auditoria, contrato e renderização entram por injecção. O controller não contém regras de cálculo de saldo, juros ou facturação.

## Testes introduzidos

`tests/field-contracts.test.js` contém testes de chaves/tipos, opções, zero monetário, números negativos/zero, data/mês/hora, compatibilidade de valores legados e normalização multi-campo. A suite Node atingiu 156/156 testes aprovados em execução anterior confirmada; o commit posterior à última ampliação do gerador ainda requer workflow.

`e2e/operational-area-audit.spec.js` tenta abrir e fechar cada um dos formulários finais no projecto desktop Chromium, conferir a quantidade de campos, presença de labels/controlos e IDs únicos. Não cria registos artificiais nem declara persistência CRUD de 200 operações.

## Lacunas remanescentes

- O inventário não substitui auditoria semântica da intenção financeira de cada campo.
- Não há ainda cenário individual de criar/editar/excluir/recarregar para cada área.
- Relações inter-área (contas, movimentos, cartões, projectos, metas e compromissos) não foram todas testadas ponta a ponta.
- Leitor de ecrã, ampliação real e verificação manual de fluxos ainda não foram certificados.
- Cada área mantém `auditStatus: inventory-only` até existir evidência específica; não recebe aprovação por fazer parte de uma lista.

## Estado

**Inventário estrutural:** concluído para 200 áreas no snapshot validado.  
**Validação do schema comum:** implementada e ligada ao inventário; última execução pendente.  
**Smoke de renderização de todos os formulários:** implementado em Playwright; resultado pendente.  
**Auditoria comportamental individual de 200 áreas:** parcial, não concluída.


## Metadados por área
Cada linha de `SPANTIAL_OPERATIONAL_AREAS.json` passou a registar:
- componentes reais do workspace (`renderWorkspace`, `renderPanel`, cartão, toolbar, preview, lista e acções de registo);
- controlos concretos derivados do tipo de cada campo (input, textarea, select personalizado, date/month, checkbox ou fieldset de multiselect);
- dependências comuns por camada, estado persistido em `financialWorkspace.<collection>` e uso de `appendAudit`;
- achados de schema, correcções (vazio quando nenhuma foi aplicada), validação de schema e cobertura E2E programada.
A dependência de storage é registada como contrato partilhado. O campo continua a distinguir schema-valid de uma auditoria comportamental.
