# SPANTIAL_ARCHITECTURE

## Estado auditado

- Repositório: `gauamers/spantial`
- Branch: `main`
- Base da auditoria: `d0541f393a65a4a3919b7d9b28b959374aa9e501`
- Módulos operacionais: exactamente 15, validados por `assertModuleRegistry()`.
- Inventário observado na árvore: 78 ficheiros, dos quais 45 em `src/` (44 JavaScript e uma folha CSS).
- Stack: módulos ES nativos no navegador; Node.js para testes; Playwright para E2E.
- Persistência: armazenamento local do navegador, com migração, backup e recuperação.

## Organização actual

- `src/app.js`: composição da aplicação, estado de interface, navegação, renderização e ligação de comandos.
- `src/app/`: registo de módulos, catálogos de conteúdo, painéis operacionais, aprendizagem e interface.
- `src/application/`: comandos/casos de uso que coordenam alterações.
- `src/domain/core/`: dinheiro, livro financeiro, contas e estado.
- `src/domain/planning/`: rendimentos e compromissos.
- `src/domain/credit/`: crédito e operações patrimoniais associadas.
- `src/domain/operations/`: operações, reconciliação e workspace financeiro.
- `src/domain/analytics/`: métricas e snapshots derivados.
- `src/domain/migration/`: importação e compatibilidade de dados.
- `src/infrastructure/`: armazenamento, backup, recuperação e diagnóstico.
- `tests/` e `e2e/`: testes unitários/regressivos e de interface.

## Contratos e invariantes

1. Domain não deve depender de DOM, app ou infraestrutura.
2. Application coordena casos de uso e não duplica fórmulas financeiras.
3. App apresenta dados e encaminha acções.
4. Infrastructure controla persistência e recuperação.
5. Analytics deriva resultados sem criar movimentos confirmados.
6. Transferências não são receitas/despesas; previsões não são liquidez confirmada; pagamento de cartão não duplica compras.
7. Migrações preservam dados desconhecidos e conteúdo de origem.

A referência normativa é `docs/ARCHITECTURE_V2.md` e `docs/FINANCIAL_INVARIANTS.md`.

## Limites identificados

`src/app.js` permanece como ponto de composição concentrado. A primeira extracção separou exemplos de campos, bloqueio de scroll de modais e controlos de legibilidade em módulos próprios. A extração é incremental; não representa modularização completa.

O mapa de módulos de interface continua separado do domínio. Os três ficheiros de painéis têm composição por spreads, pelo que a contagem textual de construtores não deve ser confundida com o número final de áreas operacionais.

## Próximas fronteiras de refactor

1. Extrair renderização de módulos sem transportar regras financeiras para a camada visual.
2. Separar navegação/centro de aprendizagem da composição principal.
3. Extrair formulários e ciclo de vida de modais com contratos testáveis.
4. Mapear dependências reais antes de remover fachadas de compatibilidade.
5. Separar CSS por camadas mantendo uma única ordem de carregamento explícita.
