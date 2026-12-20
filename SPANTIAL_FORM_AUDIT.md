# SPANTIAL_FORM_AUDIT

## Escopo e estado

A aplicação declara cerca de 200 áreas operacionais no README e na documentação de distribuição. A estrutura de painéis está repartida entre:

- `src/app/workspace-panels.js`
- `src/app/expanded-workspace-panels.js`
- `src/app/extended-workspace-panels.js`
- `src/app/workspace-ui.js`
- `src/app/workspace-field-renderers.js` (quando aplicável no inventário de versões futuras)

A leitura textual encontrou 143 chamadas directas a `PANEL(` nos ficheiros base e estendido combinados. O ficheiro expandido usa objectos importados/spreads e, portanto, a contagem simples não representa o total de painéis finais nem confirma 200 formulários únicos.

## Resultado desta tranche

- A infra-estrutura de exemplos de campos foi extraída para `src/app/forms/field-examples.js`.
- O bloqueio de scroll de modais foi extraído para `src/app/forms/modal-page-lock.js`.
- Não foi feita validação semântica individual de todas as áreas.
- Não se declara que os aproximadamente 200 formulários foram auditados ou aprovados.

## Critérios a aplicar a cada área

Cada área deve receber um identificador estável e ser verificada quanto a:
- contrato de dados e colecção persistida;
- campos, tipos, rótulos, exemplos e obrigatoriedade;
- opções predefinidas e valores iniciais seguros;
- validação e mensagens de erro;
- acções de criar, editar, excluir e cancelar;
- persistência após recarregamento;
- relações com contas, movimentos, cartões, metas e compromissos;
- estados vazios, carregamento e falha;
- acessibilidade, teclado e leitor de ecrã;
- layout em telemóvel, tablet e desktop.

## Situação

**Pendente:** inventário canónico deduplicado das áreas finais, execução dos fluxos de criação/edição/exclusão para cada área e validação dos contratos de persistência. Não se deve inferir cobertura total a partir do número de definições de painel.
