# SPANTIAL_DEPENDENCY_GRAPH

## Imports estáticos

`scripts/check-import-cycles.js` percorre imports e re-exports relativos estáticos em `src/` e é executado por `npm run check`. Uma execução validada registou **0 ciclos** no grafo analisado. Uma execução posterior de `npm run check` também passou após a criação de `src/app/entry-operations.js`.

O resultado autoriza apenas esta afirmação: **nenhum ciclo de import/export relativo estático foi detectado pelo analisador no snapshot testado**.

## Fronteiras implementadas

- `app.js` importa serviços de UI e fornece dependências explícitas.
- `module-renderer.js` recebe o contexto necessário em vez de importar o ponto de composição.
- `workspace-form-controller.js` recebe get/set de estado, save, render, auditoria e contrato por injecção.
- `entry-operations.js` recebe comandos financeiros e utilitários por injecção.
- `field-contracts.js` depende apenas de primitivas de validação/conversão injectadas.
- `storage.js` pode validar e migrar o estado sem depender da apresentação.

## Limites do analisador

O grafo estático não prova ausência de:
- imports dinâmicos calculados;
- acoplamento por `window`, `document`, `localStorage` ou globals;
- ciclos de callbacks/listeners;
- dependência semântica circular em estado persistido;
- dependências de fluxo que atravessem camadas sem import directo.

## Trabalho em aberto

A eliminação de ciclos estáticos está verificada no escopo do script. A auditoria de acoplamento runtime e a matriz de dependências específicas dos 15 módulos continuam parciais. A documentação por módulo está em `SPANTIAL_MODULE_AUDIT.md`.
