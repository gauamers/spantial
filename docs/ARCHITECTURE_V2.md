# Arquitectura do SPANTIAL

## Organização

A navegação principal passa a ter 10 espaços de utilizador que organizam 15 áreas de trabalho operacionais. As áreas incorporadas continuam a existir e são acessíveis como destinos internos. A organização do código é por responsabilidade técnica e de domínio, não por esses 10 espaços.

- `src/app.js`: composição, navegação e ciclo de renderização.
- `src/app/`: composição da aplicação, distribuição de conteúdo legado, interface e controladores.
- `src/app/navigation/`: definição dos 10 espaços principais e navegação contextual das 15 áreas de trabalho.
- `src/app/boot/`: ecrã de inicialização e verificações reais de arranque.
- `src/application/`: casos de uso e comandos que coordenam alterações de estado.
- `src/domain/core/`: dinheiro, livro de movimentações, contas e estado canónico.
- `src/domain/planning/`: fontes/ocorrências de rendimento e compromissos.
- `src/domain/credit/`: cartões, crédito, activos, metas e regras financeiras associadas.
- `src/domain/operations/`: operações recorrentes, workspace, facturas, contadores e inventário.
- `src/domain/analytics/`: snapshots, agregações e métricas derivadas.
- `src/domain/migration/`: importação, normalização e compatibilidade de dados legados.
- `src/infrastructure/`: persistência local, backups, restauração e diagnósticos.
- `tests/`: testes unitários e regressão.
- `e2e/`: fluxos de interface desktop e mobile.
- `docs/`: arquitectura, invariantes e distribuição de módulos.

## Regras de dependência

1. Domain não importa app, DOM, armazenamento ou interface.
2. Application coordena domain e não duplica regras financeiras.
3. App apresenta resultados e chama casos de uso; não implementa regras de saldo.
4. Infrastructure implementa persistência e validação/normalização de estado.
5. Analytics é derivado e nunca cria movimentações confirmadas.
6. Previsões não são movimentos confirmados; transferências internas não são despesas; pagamento de cartão não duplica compras.
7. Migrações preservam dados de origem e campos desconhecidos.
8. Cada alteração deve ser pequena, testada e limitada ao domínio afectado.

## Compatibilidade

Os ficheiros em `src/domain/*.js` são fachadas temporárias que reexportam os módulos organizados. Imports antigos e testes continuam válidos. Código novo deve usar os caminhos canónicos. Não adicionar regras às fachadas.

## Fluxo de alteração

1. Localizar o domínio.
2. Alterar a regra no pacote canónico.
3. Acrescentar teste unitário.
4. Actualizar o comando de aplicação, se necessário.
5. Ligar a interface ao comando sem duplicar a regra.
6. Executar `npm test`, `npm run check` e `npm run test:e2e`.
7. Não declarar sucesso até Actions concluir.

## Próxima etapa

Extrair formulários e renderizadores de `src/app.js` e `src/app/workspace-ui.js` em módulos menores. Fazer isso incrementalmente, sem reescrita global.
