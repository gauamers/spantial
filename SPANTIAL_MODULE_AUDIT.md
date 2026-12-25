# SPANTIAL_MODULE_AUDIT

## Escopo

A navegação apresenta 10 espaços principais; as 15 áreas abaixo permanecem acessíveis como destinos internos desses espaços.

O sistema preserva 15 áreas de trabalho operacionais, agora organizadas em 10 espaços principais de navegação. O renderer tem ramificação específica para 12 áreas; três usam a apresentação genérica orientada por descritores. Todos utilizam o estado financeiro canónico e a mesma infraestrutura partilhada de painéis e formulários. A tabela documenta as fronteiras existentes, não afirma que cada área já é um pacote independente.

| Módulo | Responsabilidade operacional | Apresentação |
|---|---|---|
| Visão geral (`overview`) | saldos derivados, resumo mensal, snapshots e estado das contas | ramo específico |
| Inteligência financeira (`intelligence`) | diagnóstico de integridade, alertas e análise de estado | ramo específico |
| Fluxo financeiro (`cashflow`) | movimentos e consultas do livro financeiro | descritores partilhados |
| Entradas avulsas (`occasional-income`) | fontes/ocorrências previstas e confirmação de recebimentos | ramo específico |
| Renda e trabalho (`income-work`) | fontes de rendimento, trabalho e registos associados | descritores partilhados |
| Protecção financeira (`financial-protection`) | planos, reservas e avaliação de cobertura | ramo específico |
| Orçamento (`budget`) | limites, envelopes e planeamento de despesas | descritores partilhados |
| Compromissos (`commitments`) | obrigações, vencimentos e confirmação de pagamento | ramo específico |
| Rotinas e assinaturas (`routines`) | regras de recorrência e geração de ocorrências | ramo específico |
| Calendário financeiro (`calendar`) | agregação temporal de vencimentos e entradas previstas | ramo específico |
| Compras e abastecimento (`shopping`) | listas, itens, compras e fluxos de abastecimento | ramo específico |
| Cofre e reservas (`vault`) | contas, reservas e disponibilidade | ramo específico |
| Metas e projectos (`goals-projects`) | metas, aportes, projectos e despesas de projecto | ramo específico |
| Crédito e património (`credit-assets`) | cartões, facturas, limites, parcelas e activos | ramo específico |
| Administração e integridade (`administration`) | definições, backup, recuperação e diagnóstico | ramo específico |

## Contratos compartilhados

Cada módulo usa, conforme as áreas registadas:
- catálogo composto `WORKSPACE_PANELS` para configuração de áreas;
- `workspace-ui.js` para resolução/renderização partilhada;
- `field-contracts.js` e `workspace-form-controller.js` para o ciclo de formulários;
- `storage.js` para persistência do estado canónico;
- comandos application/domain específicos para operações que alteram o livro.

A persistência não é duplicada por módulo. O controlador genérico de workspace não substitui operações financeiras especializadas: pagamentos, compras em cartão, transferências, confirmação de entradas e geração de recorrências continuam delegados nos comandos próprios.

## Verificações por módulo

O inventário expandido atribui cada área a um módulo e regista o ficheiro factory, colecção, campos, tipos e dependências. `SPANTIAL_OPERATIONAL_AREAS.json` é gerado em CI com:
- contagem de áreas e formulários;
- campos e tipos por módulo;
- colecções e factories de origem;
- modo de apresentação (ramo específico ou descritor comum);
- dependências partilhadas;
- estado de auditoria.

Os testes de formulário percorrem a composição integral no Playwright desktop Chromium. O resultado do smoke test ainda precisa ser concluído antes de marcar as áreas correspondentes como verificadas.

## Resultado da auditoria

- Registo e quantidade de módulos: verificados.
- Fronteiras de apresentação/serviços partilhados: documentadas.
- Contrato comum de formulários: implementado.
- Regras financeiras especializadas: permanecem nos comandos actuais, sem cópia para controllers.
- Independência estrutural dos 15 módulos: parcial.
- Auditoria individual de dependências, estado, persistência, erros, responsividade e testabilidade de todos os fluxos: parcial.
- Testes CRUD e financeiros de cada módulo: não concluídos.
