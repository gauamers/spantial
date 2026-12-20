# SPANTIAL dependency graph audit

## Static import graph result

Verified by `npm run check:imports` in GitHub Actions workflow `50671598659` (commit `4760403944b4f7dde42945fcbed879a230d3ddb4`):

- JavaScript source files analysed: **47**.
- Internal relative import/re-export edges: **94**.
- Direct or indirect cycles detected: **0**.
- Result: **passed for the static import graph**.

The executable check is `scripts/check-import-cycles.js` and is included in `npm run check`.

## Scope boundary

The analysis resolves static relative `import` and `export ... from` declarations. It does not establish absence of:

- dynamic imports whose specifier is computed;
- runtime dependencies through `window`, `document`, localStorage or other shared globals;
- callback/event cycles or hidden control-flow coupling;
- semantic dependency cycles through shared persisted state.

Therefore the narrow claim is: **no static relative import cycles were found in the 47 source files at the recorded commit**. A full architecture-coupling audit remains open.
