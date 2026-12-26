# MONETA · Banking interface architecture

## Product structure

MONETA has three primary destinations:

- **Home** — confirmed balance, account summary, recent activity, contextual shortcuts and useful recommendations.
- **Accounts** — accounts, cards and credit, cash flow, assets, statements and account records.
- **Planning** — budgets, payments, recurring activity, calendar, goals, income, protection, purchases and financial intelligence.
- **More** — settings, learning, data administration and secondary utilities. More is a separate destination, not a fourth financial dashboard.

The fifteen registered modules include Home and fourteen financial feature centres grouped beneath Accounts and Planning. Contextual navigation is allowed inside a centre, but the primary navigation remains limited to Home, Accounts and Planning.

## Interface rules

1. A feature shortcut opens a complete centre, not a one-action destination.
2. Each centre owns its own overview, specialised views and saved-record register.
3. **All records** is a register of actual saved data. It must never render the former list of empty tools, generic cards, repeated descriptions or one Add button per unused collection.
4. **New record** opens a searchable, contextual record-type picker. The selected type opens its own field definition and validation. No generic form may be reused for unrelated records.
5. Empty record types remain hidden from the register. A single empty state explains how to create the first record.
6. Advanced workflows belong in the relevant centre's **Tools** view, not in a global catalogue or an unbounded page.
7. The interface must remain compact, responsive and legible. Avoid excessive vertical scrolling, horizontal overflow, decorative empty cards and full-screen modal panels.
8. The old renderWorkspace catalogue is not part of the application render path. Workspace definitions remain as a data/form registry so existing records and specialised forms can be managed without exposing the old presentation.

## Source layout

- src/app.js: application composition, navigation, state and event wiring.
- src/app/navigation/: three primary destinations and feature-centre routing.
- src/app/banking-hub-renderer.js: feature-centre overviews and specialised banking views.
- src/app/financial-records-renderer.js: unified saved-record registers across feature centres.
- src/app/workspace-panels.js: record-type definitions and field contracts.
- src/app/workspace-ui.js: compatibility accessors for workspace record definitions and collections; not a page renderer.
- src/app/settings/: persistent display preferences and settings.
- src/application/: commands and use-case orchestration.
- src/domain/core/: money, accounts, ledger and canonical financial state.
- src/domain/planning/: income occurrences, commitments and planning rules.
- src/domain/credit/: cards, credit, assets and related calculations.
- src/domain/operations/: recurring operations, bills, utilities and inventory.
- src/domain/analytics/: derived snapshots, projections and financial intelligence.
- src/domain/migration/: import, normalisation and compatibility with existing records.
- src/infrastructure/: local persistence, validation, backup and recovery.
- tests/ and e2e/: domain, regression, accessibility, navigation and browser tests.

## Financial invariants

1. The canonical ledger remains the source of truth for confirmed financial movements.
2. Money is stored as integer cents.
3. Pending and forecast entries never increase confirmed balances.
4. Internal transfers are not income or expenses.
5. Credit-card payments do not duplicate the original purchase.
6. Contributions and withdrawals are represented as transfers where appropriate, not duplicate income/expense entries.
7. Historical records, audit events, migration data and backups must be preserved during interface refactors.
8. No interface-only refactor may silently alter persisted schemas or financial calculations.

## Navigation and view behaviour

The global utility navigation remains separate from the three primary destinations. More contains Settings and Learning, while Statements remain part of Accounts/Activity. The selected feature centre must retain its own contextual tab when a record is created, edited or deleted.

Accounts > All records is a compact register of accounts, cards, assets and ledger activity. Other centres show their own core records together with saved operational records relevant to that centre. The register is not a form catalogue.

Specialist tools such as debt simulation, card charges, meter readings, recurring batch generation, stock movements and forecast simulation are exposed inside the centre responsible for them. These operations must preserve their existing domain commands and audit behaviour.

## Validation

Before declaring a full interface migration complete, run:

- npm test
- npm run check
- npm run audit:important
- npm run audit:areas
- npm run test:e2e

GitHub Actions must complete successfully. A syntax check or unit-test pass alone is not a complete browser validation.
