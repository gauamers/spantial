# Arquitectura do SPANTIAL

## Organização

A navegação principal tem cinco áreas bancárias superiores — Account, Activity, Planning, Cards e Business — que organizam 15 módulos operacionais. Não existe menu lateral nem gaveta Navigate. As áreas incorporadas continuam acessíveis como destinos internos. A organização do código é por responsabilidade técnica e de domínio.

- `src/app.js`: composição, navegação e ciclo de renderização.
- `src/app/`: composição da aplicação, distribuição de conteúdo legado, interface e controladores.
- `src/app/navigation/`: definição das cinco áreas bancárias e navegação contextual dos 15 módulos, sem menu lateral.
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

A navegação principal segue uma estrutura bancária em camadas, sem menu lateral ou gaveta Navigate. A área Start agrupa cinco separadores superiores — Account, Activity, Planning, Cards e Business — que distribuem exactamente os quinze módulos operacionais. Quando a família seleccionada contém vários módulos, a subnavegação contextual apresenta apenas os serviços dessa família.

A navegação global é distinta da navegação bancária. Em todos os tamanhos de ecrã, a barra inferior contém Start, Statement, Learn e Settings. Estes quatro destinos utilitários não repetem os cinco separadores bancários; Settings concentra preferências e personalização.

O Start é um dashboard bancário balance-first: saldo confirmado, um conjunto contextual de quatro a seis acções rápidas, recomendações internas baseadas em actividade confirmada recente e utilização real dos módulos, resumo mensal e listas compactas de contas, actividade e compromissos. As acções só aparecem quando o destino pode ser utilizado; a transferência, por exemplo, exige pelo menos duas contas. Recomendações podem ser dispensadas e essa escolha fica guardada localmente. Não há publicidade, investimentos fictícios nem catálogo de ferramentas na página inicial. A análise detalhada pertence ao módulo Intelligence.

Statement é uma vista própria do livro financeiro, com filtros por receitas, despesas, transferências e pendentes. Os totais confirmados excluem transferências e registos pendentes; a vista não altera o livro nem os saldos.

Dentro dos catorze módulos operacionais, as categorias são grupos verticais expansíveis, sem filtros horizontais nem contadores decorativos. Cada ferramenta tem uma linha de identificação, descrição, acção de criação e acesso expansível aos registos existentes; listas curtas podem permanecer abertas e colecções maiores começam recolhidas. Os 200 formulários e as suas colecções foram preservados. Doze ferramentas que pertenciam ao antigo módulo overview foram redistribuídas por Intelligence, Cashflow, Vault, Budget e Commitments, para que Start deixe de funcionar como um catálogo operacional. Esta reorganização não altera o livro canónico nem as regras de confirmação.

As preferências de tema, tamanho de texto, densidade e movimento são guardadas em `src/app/settings/display-preferences.js` e só são alteradas na página dedicada de Settings. Idioma/moeda, pressupostos financeiros, exportação e restauro também são agrupados nessa página. As preferências visuais não alteram o estado financeiro.

## Próxima etapa

Extrair os renderizadores de módulos e formulários de `src/app.js` e `src/app/workspace-ui.js` em módulos menores. Fazer isso incrementalmente, sem reimplementar regras do livro financeiro nem alterar o schema persistido.
