# MONETA

A clean personal banking interface by SOUTHSTAR.

## Current scope

MONETA is currently a visual banking shell only. It contains:
- Home, Accounts and Planning navigation.
- A More control reserved for future settings.
- A single account balance display, initially **R$ 0,00**.
- Responsive desktop and mobile presentation.

There are no connected financial services, accounts, transactions, authentication flows, forms, or live data integrations in this shell. The displayed balance is a static placeholder, not a real account balance.

## Run locally

Serve the repository over HTTP:

```sh
python3 -m http.server 4173
```

Then open http://localhost:4173.

## Verification

```sh
npm test
npm run check
npm run test:e2e
```
