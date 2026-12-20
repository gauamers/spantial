# SPANTIAL 500+ · Relatório de auditoria e oportunidades

Data de referência: 20 de Dezembro de 2026  
Repositório: `gauamers/spantial`  
Ramo auditado: `main`

## Resultado executivo

A revisão examinou a árvore completa do repositório (75 ficheiros), os 15 módulos de utilizador, o catálogo de 200 áreas operacionais, camadas de domínio/aplicação/infraestrutura, interface, estilos, documentação, testes unitários e fluxos E2E existentes.

**A meta de 500 melhorias não foi alcançada.** Esta tranche regista 58 alterações funcionais e distintas. Não foram contadas repetições de CSS por selector, alterações de formatação ou linhas de documentação como melhorias independentes. O número é deliberadamente inferior à meta e não constitui aprovação final do produto.

A arquitectura de exactamente 15 módulos foi preservada. Nenhum módulo operacional foi criado ou removido.

## Inventário observado

- 15 módulos registados em `src/app/module-registry.js`.
- 200 áreas operacionais distribuídas pelos ficheiros de workspace.
- Estado financeiro canónico com esquema V4.
- Persistência local por `localStorage`, backup e recuperação JSON.
- Domínio dividido em dinheiro/livro, crédito, planeamento, operações, analytics e migração.
- Interface ainda composta por um ficheiro de composição volumoso e uma folha CSS historicamente acumulada.

## Problemas descobertos e decisão tomada

### Corrigidos nesta tranche

1. **Saldo a incluir datas futuras:** o valor padrão de referência era `9999-12-31`. Foi alterado para a data local actual e foram adicionadas regressões.
2. **Agregações monetárias frágeis:** renderer e domínio de cartão tinham somas sem controlo de overflow. Foram unificados formatadores e protegidos somatórios.
3. **Reserva desalinhada:** saldo e medidores usavam uma referência temporal inadequada, alvos manuais/inactivos ou uma propriedade duplicada. Foram alinhados com contas e planos activos.
4. **Metas não canónicas:** o progresso financeiro lia a colecção auxiliar de planeamento. Passou a ser derivado das metas canónicas e de transferências confirmadas.
5. **Resgates ausentes:** foi criado um fluxo de transferência interna com limite pelo progresso líquido e pelo saldo disponível na conta de reserva, sem despesa duplicada.
6. **Metas inactivas:** fundos acumulados continuam recuperáveis; novos aportes permanecem bloqueados.
7. **Quantidades de compra:** valores inválidos já não são substituídos silenciosamente por uma unidade; quantidades fraccionárias são calculadas em centavos inteiros.
8. **Gaveta lateral obsoleta:** regras CSS e consultas JS sem correspondência no HTML foram removidas da origem.
9. **Identidade ESM e arquitectura:** imports duplicados e query strings internas foram removidos; existem guardrails para resolução de imports, independência do domínio e ciclos.
10. **Persistência estrutural:** colecções operacionais agora verificam o tipo de cada item e unicidade/validade dos IDs presentes, mantendo compatibilidade com registos legados sem ID.

### Ainda não corrigidos

- **Retenção de 36 meses:** existem `retentionEnabled`, `retentionMonths: 36` e um objecto `retentionArchive`, mas não foi encontrado um processo activo de arquivo/expurgo. Implementá-lo sem saldos de abertura, consulta histórica, referências de cartões/facturas e reconciliação seria arriscado. O requisito permanece pendente.
- **Validação semântica dos 200 formulários:** a validação nova cobre a estrutura de cada registo e IDs presentes; não é um schema de campos completo por painel nem valida todas as relações cruzadas.
- **Monólito da interface:** `src/app.js` ainda concentra composição, eventos, formulários, modais e renderização. A extracção precisa de acontecer incrementalmente com cobertura E2E por fluxo.
- **CSS legado:** a gaveta antiga foi removida, mas a folha ainda contém muitas declarações `!important` e decisões históricas. A limpeza restante requer refactor por componente, não remoção em massa.
- **Matriz de navegadores:** os testes automáticos actuais centram-se em Chromium desktop e móvel. Firefox e WebKit não foram validados nesta tranche.
- **Acessibilidade avançada:** existem melhorias de foco e modais, mas não foi feita uma auditoria automatizada WCAG/axe completa nem uma verificação manual integral com leitor de ecrã.
- **Integração de ponta a ponta:** não existe ainda uma matriz Playwright exaustiva que percorra todos os fluxos financeiros e as interacções entre os 15 módulos.
- **Segurança:** foi analisada a fronteira de persistência e a validação de registos; CSP, política de permissões e testes sistemáticos de XSS ainda precisam de uma auditoria própria.

## Resultados de teste

### Confirmados
No commit `315b6e095026d8bdc8d9d7ebf35e1b592a9a9896`:
- `npm test`: 135 testes aprovados, 0 falhas.
- `npm run check`: validação sintáctica concluída.
- Workflow de verificação: sucesso.
- GitHub Pages: build e publicação concluídos com sucesso.

### Pendentes no HEAD posterior
- Dois testes adicionais de validação estrutural foram acrescentados depois do commit acima; aguarda-se resultado final no HEAD actual.
- Foi acrescentado um fluxo Playwright para executar um resgate real de meta no browser; aguarda-se conclusão do job E2E.
- A compilação Pages do HEAD actual precisa de resultado final.
- Não foi executada auditoria automatizada axe/WCAG completa, nem testes Firefox/WebKit.

## Critérios de aceitação não satisfeitos

- [ ] 500+ melhorias distintas, documentadas e verificadas.
- [ ] Motor de retenção/arquivo de 36 meses com saldos de abertura e consulta histórica.
- [ ] Validação semântica completa dos 200 tipos de registo e relações cruzadas.
- [ ] Playwright aprovado no HEAD mais recente.
- [ ] Matriz E2E transversal nos 15 módulos.
- [ ] Testes Firefox e WebKit.
- [ ] Auditoria automatizada e manual de acessibilidade.
- [ ] Refactor incremental de `src/app.js` e CSS residual concluído.
- [ ] Segunda auditoria independente depois das correcções finais.

## Sequência seguinte recomendada

1. Confirmar CI, Playwright e Pages no HEAD actual.
2. Especificar o arquivo de 36 meses com saldo de abertura, consultas históricas e integridade de ciclos de cartão antes de mover/eliminar qualquer registo.
3. Definir schemas versionados para os modelos financeiros e operacionais críticos.
4. Extrair serviços e renderizadores de `src/app.js` por responsabilidade, com testes de integração e E2E.
5. Reduzir CSS legado por componente e comparar comportamento visual.
6. Expandir a matriz de navegadores e acessibilidade.
7. Continuar a contagem apenas com alterações implementadas e verificadas; tarefas planeadas não entram no total.
