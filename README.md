# MONETA

A manual personal-finance and household-planning workspace by SOUTHSTAR.

MONETA is not a bank and does not connect to financial institutions, collect banking credentials or import live balances. People enter and manage their own records.

## Financial profiles

- One profile for BRL (Brazilian Real).
- One optional second profile for either USD (United States Dollar) or CAD (Canadian Dollar).
- Each profile has its own accounts, records, forecasts, grocery prices and household roster.
- Currency switching never converts or merges balances.
- Each profile can list up to seven household members, including its owner.

**Current sharing boundary:** household members are local identities used for attributing spending and responsibilities within the same browser profile. Separate sign-ins, invitations and cross-device synchronisation are not yet connected to the SOUTHSTAR HUB membership service.

## Household and grocery intelligence

- Attribute income, spending and bills to a household member.
- Allocate a spending record to one person or share its cost across active household members.
- Build dated grocery lists and record products, labels, stores, package sizes and prices.
- Compare equivalent unit prices (kg, g, litre, mL and count).
- Complete a shopping list as one confirmed expense; purchased products contribute their observed prices to history.
- Estimate an essential monthly basket using the household's own product prices and expected quantities.
- Use future grocery-list totals and the personal essential basket in the cash-flow forecast.

## Exchange-rate intelligence

MONETA compares four independent reference sources for USD/BRL and CAD/BRL:

1. AwesomeAPI market midpoint (average of bid and ask).
2. Banco Central do Brasil PTAX reference (average of purchase and sale).
3. Frankfurter central-bank reference blend.
4. ExchangeRate-API daily reference rate.

Fresh observations within 3.5% of the median are averaged. Outliers, unavailable sources, publication dates, cache age and confidence are shown separately. A cached quote is never labelled as a newly fetched quote.

The World Bank household price-level indicator (PA.NUS.PRVT.PLI) is shown as an annual national comparison, with the United States = 100. It is not a live local price quote. MONETA keeps this macro indicator separate from the household's own grocery-price history.

Exchange rates are informational estimates only. Actual bank, cash, card, remittance and exchange-counter rates may differ. External providers can fail or change their terms; MONETA keeps the last cached observations and marks their age.

## Balance and planning rules

- Money is stored as integer cents.
- Tracked balances are calculated from manual opening account amounts, confirmed income, confirmed spending and internal transfers.
- Internal transfers affect the source and destination accounts but are not income or expense.
- Expected income, scheduled client visits, unpaid bills, subscriptions, future instalments and planned grocery lists remain forecasts.
- Marking a bill or instalment paid creates one confirmed expense.
- Marking a client visit received creates one confirmed income record.
- Completing a grocery list creates one confirmed expense for the purchased items and stores product-price observations.
- A planned or expected grocery basket does not affect the confirmed balance.
- Goals, reserves and planned purchases track progress without silently creating account movements.

## Local storage and backups

Financial profile records are stored separately in this browser's local storage. Export a profile backup regularly. Local storage is not a substitute for an external backup and does not sync household members across devices.

## Run locally

Serve the repository over HTTP:

```sh
python3 -m http.server 4173
```

Open http://localhost:4173. The SOUTHSTAR HUB access check exempts localhost for development.

## Verification

```sh
npm test
npm run check
npm run test:e2e
```
