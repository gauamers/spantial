# SPANTIAL_TEST_REPORT

## Execuções conhecidas antes desta tranche

O relatório de auditoria anterior registou 141 testes unitários/regressivos aprovados e validação sintáctica concluída para o código daquela revisão. Esse resultado não é automaticamente transferível para os commits desta refactorização.

## Testes adicionados nesta tranche

- `tests/field-examples.test.js`: exemplos por semântica do rótulo, tipo nativo, campos numéricos, normalização de acentos e fallback.
- O teste é executado pelo comando existente `npm test` (`node --test tests/*.test.js`).

## Testes requeridos ainda não comprovados

- E2E para persistência A-/A+ após reload.
- E2E para bloqueio e restauração do scroll em modal.
- E2E de foco, Escape e submissão de formulários.
- Playwright nos fluxos de criação/edição/exclusão das 15 áreas de módulo.
- Testes de browser Firefox e WebKit.
- Auditoria automatizada WCAG/axe.
- Verificação completa de listeners e observers em fluxos repetidos.

## Ferramentas disponíveis

- `npm test`: Node test runner.
- `npm run check`: `node --check` sobre JavaScript em src/tests/e2e.
- `npm run test:e2e`: Playwright.
- Não existe ESLint, Prettier, Stylelint ou TypeScript configurado em `package.json`. Não foram instalados nesta tranche; a adopção deve ocorrer após definir configuração compatível e baseline, não por instalação indiscriminada.

## Estado

A verificação dos commits desta tranche depende da conclusão dos workflows GitHub Actions. Até lá, os novos testes são **adicionados, mas não declarados aprovados**.


## Evidência Playwright do commit 398ff294

Workflow `50671099142`, job `156355088505`, projecto Chromium desktop/mobile:

- Resultado global: **falhou**.
- Testes aprovados: 39.
- Testes reprovados: 25.
- Falhas observadas: fecho do menu, dimensões/rolagem de conteúdo e modais, alinhamento de checkbox/rótulos e selecção de áreas operacionais em alguns percursos.
- Artefacto de evidência: [spantial-visual-test-evidence](https://github.com/gauamers/spantial/actions/runs/50671099142/artifacts/17384059069).

Este resultado não deve ser confundido com a suite Node: no mesmo workflow, `npm test` e `npm run check` passaram, mas a suite de browser falhou. A contagem de 39/25 corresponde aos projectos desktop e mobile Chromium daquele commit e não valida Firefox ou WebKit.

## Matriz de navegadores ampliada

O Playwright foi configurado para executar desktop Chromium, mobile Chromium, desktop Firefox e desktop WebKit. O workflow principal foi alterado para instalar os três motores. **A configuração está implementada, mas os novos projectos ainda não têm execução concluída e aprovada** nesta data. O workflow anterior estava limitado a Chromium.

## Auditoria de acessibilidade

Os testes existentes verificam alguns comportamentos de foco e controlos, mas não existe ainda execução de axe/WCAG 2.2 AA nem revisão manual sistemática com leitor de ecrã. Conformidade WCAG: **não verificada**.


## Verificação estática concluída no commit 7491a47

Workflow GitHub Actions `50671629603`, job `156356772023`, conclusão **success**:

- Sintaxe: 67 ficheiros JavaScript verificados.
- Grafo estático: 47 ficheiros, 94 arestas internas, 0 ciclos.
- Guardrails CSS: seis ficheiros CSS, uma raiz de tokens, 1.574 ocorrências `!important`, sem selectores de navegação legada identificados.
- Node test runner: 148 testes, 148 aprovados, 0 falhas.

O resultado confirma as verificações estáticas e os testes Node naquele commit. Não confirma E2E, Firefox, WebKit, WCAG ou a auditoria individual das 1.574 declarações CSS.
