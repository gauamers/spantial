import { buildFinancialSnapshot } from "./financial-snapshot.js";
import { forecastCashFlow } from "../operations/advanced-operations.js";
import { assertSafeIntegerCents } from "../core/money.js";
import { currentLocalISODate, isISODate, isISOMonth } from "../core/ledger.js";

const add = (left, right) => assertSafeIntegerCents(left + right);
const sum = values => values.reduce((total, value) => add(total, value), 0);

export function buildFinancialIntelligence(state, {
  asOf = currentLocalISODate(),
  month = asOf.slice(0, 7),
  forecastMonths = state?.financialWorkspace?.settings?.forecastMonths ?? 6,
  incomePercent = 0,
  expensePercent = 0
} = {}) {
  if (!state || !Array.isArray(state.accounts) || !Array.isArray(state.transactions)) {
    throw new TypeError("Financial intelligence requires accounts and the universal ledger.");
  }
  if (!isISODate(asOf) || !isISOMonth(month)) {
    throw new TypeError("The intelligence reference date or month is invalid.");
  }

  const snapshot = buildFinancialSnapshot(state, { asOf, month });
  const forecast = forecastCashFlow(state, {
    asOf, months: forecastMonths, incomePercent, expensePercent,
    referenceIncomeCents: state.financialWorkspace?.preferences?.referenceNetIncomeCents ?? null
  });
  const accountById = new Map(state.accounts.map(account => [account.id, account]));
  const balanceEntries = Object.entries(snapshot.balances);
  const everydayCashCents = sum(balanceEntries
    .filter(([id]) => ["cash", "bank"].includes(accountById.get(id)?.type))
    .map(([, balance]) => balance));
  const savingsAndReserveCents = sum(balanceEntries
    .filter(([id]) => ["savings", "reserve"].includes(accountById.get(id)?.type))
    .map(([, balance]) => balance));
  const totalLiquidCents = add(everydayCashCents, savingsAndReserveCents);
  const reserveBalanceCents = sum(balanceEntries
    .filter(([id]) => accountById.get(id)?.type === "reserve")
    .map(([, balance]) => Math.max(0, balance)));
  const creditDebtCents = sum(balanceEntries
    .filter(([id]) => accountById.get(id)?.type === "credit")
    .map(([, balance]) => Math.max(0, -balance)));
  const cardAccounts = new Set((state.creditCards ?? []).map(card => card.accountId));
  const cardDebts = (state.creditCards ?? []).map(card => {
    const balanceCents = Math.max(0, -(snapshot.balances[card.accountId] ?? 0));
    if (balanceCents <= 0) return null;
    return Object.freeze({
      id: "credit-card-" + card.id,
      creditCardId: card.id,
      name: card.name,
      typeLabel: "Cartão de crédito",
      source: "credit-card",
      balanceCents,
      annualInterestPercent: Number(card.revolvingMonthlyPercent ?? 0) * 12,
      minimumPaymentCents: Number.isSafeInteger(card.minimumPaymentCents) ? card.minimumPaymentCents : 0
    });
  }).filter(Boolean);
  const unassignedCreditDebts = state.accounts
    .filter(account => account.type === "credit" && !cardAccounts.has(account.id))
    .map(account => {
      const balanceCents = Math.max(0, -(snapshot.balances[account.id] ?? 0));
      if (balanceCents <= 0) return null;
      return Object.freeze({
        id: "credit-account-" + account.id,
        name: account.name,
        typeLabel: "Conta de crédito",
        source: "credit-account",
        balanceCents,
        annualInterestPercent: 0,
        minimumPaymentCents: 0
      });
    }).filter(Boolean);
  const recordedLiabilities = (state.financialWorkspace?.liabilities ?? [])
    .filter(liability => liability?.status !== "paid" && Number.isSafeInteger(liability?.balanceCents) && liability.balanceCents > 0)
    .map(liability => Object.freeze({
      id: liability.id,
      name: liability.name,
      typeLabel: "Empréstimo",
      source: "liability",
      balanceCents: liability.balanceCents,
      annualInterestPercent: liability.annualInterestPercent ?? null,
      interestPercent: liability.interestPercent ?? null,
      minimumPaymentCents: liability.minimumPaymentCents ?? 0
    }));
  const debtPortfolio = Object.freeze([...recordedLiabilities, ...cardDebts, ...unassignedCreditDebts]);
  const portfolioDebtCents = sum(debtPortfolio.map(debt => debt.balanceCents));
  const assetValueCents = sum((state.assets ?? []).filter(asset => asset?.active !== false)
    .map(asset => Number.isSafeInteger(asset?.currentValueCents) && asset.currentValueCents > 0 ? asset.currentValueCents : 0));
  const recordedLiabilityCents = sum(recordedLiabilities.map(liability => liability.balanceCents));
  const totalDebtCents = portfolioDebtCents;
  const netWorthCents = assertSafeIntegerCents(snapshot.totalBalanceCents + assetValueCents - recordedLiabilityCents);

  const confirmedExpenses = state.transactions.filter(tx =>
    tx?.status === "confirmed" && tx.type === "expense" &&
    isISODate(tx.date) && tx.date.slice(0, 7) === month &&
    Number.isSafeInteger(tx.amountCents) && tx.amountCents > 0
  );
  const budgets = (state.budgets ?? [])
    .filter(budget => budget?.active !== false && budget.month === month)
    .map(budget => {
      const spentCents = sum(confirmedExpenses
        .filter(tx => tx.categoryId === budget.categoryId)
        .map(tx => tx.amountCents));
      return Object.freeze({
        id: budget.id, name: budget.name, categoryId: budget.categoryId,
        limitCents: budget.limitCents, spentCents,
        remainingCents: assertSafeIntegerCents(budget.limitCents - spentCents),
        utilisationPercent: budget.limitCents > 0 ? (spentCents / budget.limitCents) * 100 : null,
        status: spentCents > budget.limitCents ? "over" : spentCents === budget.limitCents ? "at-limit" : "within"
      });
    });

  const envelopes = (state.financialWorkspace?.envelopes ?? [])
    .filter(envelope => envelope?.active !== false && envelope.month === month)
    .map(envelope => {
      const categoryText = String(envelope.category ?? "").trim().toLocaleLowerCase("en-CA");
      const category = (state.financialWorkspace?.categories ?? []).find(item =>
        item?.id === envelope.category ||
        String(item?.name ?? "").trim().toLocaleLowerCase("en-CA") === categoryText
      );
      const categoryIds = new Set([envelope.category, category?.id].filter(Boolean));
      const spentCents = sum(confirmedExpenses
        .filter(tx => categoryIds.has(tx.categoryId))
        .map(tx => tx.amountCents));
      const allocatedCents = Number.isSafeInteger(envelope.allocatedCents) && envelope.allocatedCents >= 0
        ? envelope.allocatedCents : 0;
      return Object.freeze({
        id: envelope.id, name: envelope.name, category: envelope.category,
        month: envelope.month, priority: envelope.priority ?? null,
        allocatedCents, spentCents,
        remainingCents: assertSafeIntegerCents(allocatedCents - spentCents),
        utilisationPercent: allocatedCents > 0 ? (spentCents / allocatedCents) * 100 : null,
        status: spentCents > allocatedCents ? "over" : spentCents === allocatedCents ? "at-limit" : "within"
      });
    });

  const protectionPlans = (state.protectionPlans ?? [])
    .filter(plan => plan?.active !== false)
    .map(plan => {
      const reserve = snapshot.balances[plan.reserveAccountId] ?? 0;
      const monthlyEssentialCents = Number.isSafeInteger(plan.monthlyEssentialCents) && plan.monthlyEssentialCents > 0
        ? plan.monthlyEssentialCents : null;
      const targetCents = Number.isSafeInteger(plan.targetCents) ? plan.targetCents : 0;
      const emergencyMonths = Number(state.financialWorkspace?.settings?.emergencyMonths ?? 3);
      const recommendedTargetCents = monthlyEssentialCents
        ? assertSafeIntegerCents(monthlyEssentialCents * emergencyMonths)
        : targetCents;
      const availableCents = Math.max(0, reserve);
      return Object.freeze({
        id: plan.id, name: plan.name, reserveAccountId: plan.reserveAccountId,
        availableCents, targetCents,
        gapCents: Math.max(0, targetCents - availableCents),
        recommendedTargetCents,
        recommendedGapCents: Math.max(0, recommendedTargetCents - availableCents),
        emergencyMonths,
        monthlyEssentialCents,
        coverageMonths: monthlyEssentialCents ? availableCents / monthlyEssentialCents : null,
        recommendedStatus: availableCents >= recommendedTargetCents ? "covered" : "gap"
      });
    });

  const overdueCommitments = (state.commitments ?? []).filter(item =>
    item?.active !== false && ["open", "scheduled", "deferred"].includes(item.status) &&
    isISODate(item.dueDate) && item.dueDate < asOf && !item.transactionId
  );
  const nextProjectedBalanceCents = forecast.projection[0]?.projectedBalanceCents ?? snapshot.totalBalanceCents;
  const lowestProjectedBalanceCents = forecast.projection.reduce(
    (lowest, row) => Math.min(lowest, row.projectedBalanceCents),
    forecast.carryForward?.projectedOpeningBalanceCents ?? snapshot.totalBalanceCents
  );
  const activeReservePlans = (state.financialWorkspace?.reservePlans ?? [])
    .filter(plan => plan?.active !== false);
  const reservePlanTargetCents = sum(activeReservePlans.map(plan =>
    Number.isSafeInteger(plan.targetCents) && plan.targetCents > 0 ? plan.targetCents : 0
  ));
  const impliedEssentialMonthlyCents = activeReservePlans.reduce((total, plan) => {
    const target = Number.isSafeInteger(plan.targetCents) && plan.targetCents > 0 ? plan.targetCents : 0;
    const months = Number(plan.monthsCoverage);
    return months > 0 && Number.isFinite(months) ? total + target / months : total;
  }, 0);
  const reservePlanning = Object.freeze({
    planCount: activeReservePlans.length,
    targetCents: reservePlanTargetCents,
    availableCents: reserveBalanceCents,
    gapCents: Math.max(0, reservePlanTargetCents - reserveBalanceCents),
    progressPercent: reservePlanTargetCents > 0 ? reserveBalanceCents / reservePlanTargetCents * 100 : null,
    impliedEssentialMonthlyCents: impliedEssentialMonthlyCents > 0 ? Math.round(impliedEssentialMonthlyCents) : null,
    coverageMonths: impliedEssentialMonthlyCents > 0 ? reserveBalanceCents / impliedEssentialMonthlyCents : null
  });
  const definedReserveCoverage = protectionPlans
    .filter(plan => Number.isFinite(plan.coverageMonths) && plan.coverageMonths >= 0)
    .map(plan => plan.coverageMonths);
  if (reservePlanning.coverageMonths !== null) definedReserveCoverage.push(reservePlanning.coverageMonths);
  // Emergency coverage is based on explicitly declared essential monthly
  // costs, not the user's entire spending average.
  const reserveCoverageMonths = definedReserveCoverage.length
    ? Math.min(...definedReserveCoverage) : null;
  const alerts = [];
  const integrityErrors = snapshot.qualityIssues.filter(issue => issue.severity === "error");
  const integrityWarnings = snapshot.qualityIssues.filter(issue => issue.severity === "warning");
  if (integrityErrors.length) alerts.push(Object.freeze({
    code: "financial-data-integrity",
    severity: "high",
    count: integrityErrors.length,
    message: "Some financial records point to missing or incompatible records. Review the data links before relying on the analysis."
  }));
  else if (integrityWarnings.length) alerts.push(Object.freeze({
    code: "financial-data-review",
    severity: "medium",
    count: integrityWarnings.length,
    message: "Some optional links between financial records could not be verified."
  }));
  if (lowestProjectedBalanceCents < 0) alerts.push(Object.freeze({
    code: "projected-negative-balance", severity: "high",
    amountCents: Math.abs(lowestProjectedBalanceCents),
    message: "The projected combined account position falls below zero within the selected forecast."
  }));
  const overBudgetRecords = [...budgets, ...envelopes].filter(item => item.status === "over");
  if (overBudgetRecords.length) alerts.push(Object.freeze({
    code: "budget-overrun", severity: "medium",
    count: overBudgetRecords.length,
    amountCents: sum(overBudgetRecords.map(item => Math.abs(item.remainingCents))),
    message: "One or more category budgets or spending envelopes are already over their monthly limit."
  }));
  if (overdueCommitments.length) alerts.push(Object.freeze({
    code: "overdue-commitments", severity: "medium",
    count: overdueCommitments.length,
    amountCents: sum(overdueCommitments.map(item => Number.isSafeInteger(item.amountCents) ? item.amountCents : 0)),
    message: "There are unpaid commitments past their due date."
  }));
  if (reserveCoverageMonths !== null) {
    const requiredMonths = Number(state.financialWorkspace?.settings?.emergencyMonths ?? 3);
    if (reserveCoverageMonths < requiredMonths) alerts.push(Object.freeze({
      code: "reserve-below-target", severity: "info",
      coverageMonths: reserveCoverageMonths, requiredMonths,
      message: "The reserve balance is below the configured essential-expense coverage target."
    }));
  }

  return Object.freeze({
    asOf, month, currency: state.settings?.currency ?? "BRL",
    snapshot, forecast, debtPortfolio,
    integrity: Object.freeze({
      issueCount: snapshot.qualityIssues.length,
      errorCount: integrityErrors.length,
      warningCount: integrityWarnings.length,
      issues: snapshot.qualityIssues
    }),
    liquidity: Object.freeze({
      everydayCashCents, savingsAndReserveCents, totalLiquidCents,
      reserveBalanceCents, creditDebtCents, recordedLiabilityCents,
      totalDebtCents, assetValueCents, netWorthCents,
      netLiquidAfterCreditCents: assertSafeIntegerCents(totalLiquidCents - totalDebtCents)
    }),
    budgets: Object.freeze(budgets),
    envelopes: Object.freeze(envelopes),
    reservePlanning,
    protectionPlans: Object.freeze(protectionPlans),
    overdueCommitments: Object.freeze(overdueCommitments),
    projectionRisk: Object.freeze({
      nextProjectedBalanceCents, lowestProjectedBalanceCents,
      negativeProjection: lowestProjectedBalanceCents < 0, reserveCoverageMonths
    }),
    alerts: Object.freeze(alerts)
  });
}
