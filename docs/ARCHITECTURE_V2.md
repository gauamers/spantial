# Arquitectura do SPANTIAL

## Organização

A navegação principal passa a ter 10 espaços de utilizador que organizam 15 áreas de trabalho operacionais. As áreas incorporadas continuam a existir e são acessíveis como destinos internos. A organização do código é por responsabilidade técnica e de domínio, não por esses 10 espaços.

- `src/app.js`: composição, navegação e ciclo de renderização.
- `src/app/`: composição da aplicação, distribuição de conteúdo legado, interface e controladores.
- `src/app/navigation/`: definição dos 10 espaços, navegação lateral desktop, gaveta mobile e navegação contextual das 15 áreas.
- `src/app/settings/`: preferências de apresentação isoladas do dashboard, página de definições e controlos persistentes de visualização.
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

## Experiência da aplicação

A navegação principal segue uma estrutura bancária em camadas. No desktop e no telemóvel, cinco separadores horizontais — Account, Activity, Planning, Cards e Business — agrupam exactamente os quinze destinos operacionais. A selecção de uma família apresenta apenas os respectivos serviços na subnavegação contextual. A gaveta Navigate mantém a pesquisa e o acesso directo a todos os quinze destinos; Settings e Learning centre continuam separados da navegação financeira. O tema claro é o padrão; o tema escuro continua opcional.

Dentro de cada módulo, as categorias operacionais aparecem como separadores próprios. Apenas a categoria seleccionada é exibida; os restantes grupos ficam ocultos até serem escolhidos. Os cartões usam resumos compactos dos campos e acentos de cor distintos, sem prévias escuras repetitivas. Esta camada altera apenas a apresentação: os 200 formulários operacionais, as colecções, o livro canónico e as regras de confirmação continuam preservados.

O dashboard inicial segue uma hierarquia de banco digital: saldo consolidado com ocultação de valores, acções rápidas, entradas/saídas confirmadas, património, dívida, contas registadas, actividade confirmada, pagamentos próximos, progresso de orçamento e cobertura da reserva. A análise visual detalhada e os registos operacionais continuam ligados ao mesmo estado financeiro.

As preferências de tema, tamanho de texto, densidade e movimento são guardadas em `src/app/settings/display-preferences.js` e só são alteradas na página dedicada de Settings. Idioma/moeda, pressupostos financeiros, exportação e restauro também são agrupados nessa página. As preferências visuais não alteram o estado financeiro.

## Próxima etapa

Extrair os renderizadores de módulos e formulários de `src/app.js` e `src/app/workspace-ui.js` em módulos menores. Fazer isso incrementalmente, sem reimplementar regras do livro financeiro nem alterar o schema persistido.
