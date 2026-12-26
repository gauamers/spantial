# MONETA

A professional personal-finance organisation workspace by SOUTHSTAR.

MONETA is a manual planning and guidance tool. It is **not a bank**, does not connect to financial institutions, does not read bank credentials, and does not import live balances. People enter and manage their own information.

## The 20 work areas

1. Payment plans and instalments
2. Clients and service diary
3. Expected income sources
4. Confirmed income records
5. Confirmed spending log
6. Category budgets
7. Bills and due dates
8. Subscriptions and renewals
9. Financial calendar
10. Goals
11. Earmarked reserves
12. Debt tracker
13. Planned purchases
14. Instalment simulator
15. Manual accounts
16. Assets
17. Net-worth estimate
18. Cash-flow forecast
19. Service and quote calculator
20. Monthly review

## How the numbers work

- Money is stored as integer cents.
- The tracked balance is derived from manually entered opening account amounts plus confirmed income, less confirmed spending.
- Expected income, scheduled client visits, unpaid bills, subscriptions and future instalments remain forecasts. They never increase or decrease the confirmed balance.
- Marking a client visit as received creates one confirmed income entry. Cancelling a scheduled visit does not create a receipt.
- Marking a bill or instalment paid creates one confirmed expense entry.
- Goals, reserves and purchase plans track progress separately. They do not silently create cash movements.
- Information is saved in the browser's local storage on the current device.

## Backup

Use **Export backup** in the footer to download a JSON copy of the current workspace. Browser-local data is not a substitute for an external backup.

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
