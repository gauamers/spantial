const formatHubDate = (value, locale) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return "Date not set";
  const date = new Date(value + "T12:00:00");
  return Number.isNaN(date.getTime()) ? "Date not set" : date.toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric" });
};

function tabBar(items, selected, label) {
  return '<nav class="moneta-hub-tabs" aria-label="' + label + '">' +
    items.map(([key, title]) => '<button type="button" data-hub-tab="' + key + '" class="' + (selected === key ? "is-active" : "") + '"' + (selected === key ? ' aria-current="page"' : "") + '>' + title + '</button>').join("") +
    '</nav>';
}

function hero(kind, eyebrow, title, description, actions = "") {
  return '<header class="hub-hero hub-hero-' + kind + '"><div><p class="bank-eyebrow">' + eyebrow + '</p><h2>' + title + '</h2><p>' + description + '</p>' +
    (actions ? '<div class="hub-hero-actions">' + actions + '</div>' : "") + '</div></header>';
}

function kpis(items) {
  return '<div class="hub-kpi-grid">' + items.map(item => '<article><span>' + item.label + '</span><strong>' + item.value + '</strong><small>' + item.note + '</small></article>').join("") + '</div>';
}

function panelHeader(eyebrow, title, description, action = "") {
  return '<header><div><p class="bank-eyebrow">' + eyebrow + '</p><h3>' + title + '</h3>' + (description ? '<p>' + description + '</p>' : '') + '</div>' + action + '</header>';
}

function emptyState(title, description, action = "") {
  return '<div class="hub-empty"><strong>' + title + '</strong><span>' + description + '</span>' + action + '</div>';
}

function financeRow({ mark = "•", tone = "", title, detail = "", amount = "", action = "", date = "" }) {
  return '<article class="hub-finance-row">' +
    (date ? '<span class="hub-row-date">' + date + '</span>' : '<span class="hub-row-mark ' + tone + '">' + mark + '</span>') +
    '<span class="hub-row-copy"><strong>' + title + '</strong><small>' + detail + '</small></span>' +
    (amount ? '<span class="hub-row-value"><b>' + amount + '</b></span>' : "") + action + '</article>';
}

function quickActions(items) {
  return '<div class="hub-quick-actions">' + items.map(item => '<button type="button" ' + item.attrs + '>' + item.label + '</button>').join("") + '</div>';
}

export function renderBankingHub(moduleId, selectedTab, context) {
  const {
    state, profileLedger, balances, money, esc, month, currentDate,
    getInterfaceLanguage, cardAvailableLimit, cardStatement, cardCycleForDate,
    goalProgress, projectUsage, renderStatementPage, diagnoseState,
    buildFinancialIntelligence
  } = context;
  const transactions = profileLedger.transactions ?? [];
  const accounts = (profileLedger.accounts ?? []).filter(account => !account.archivedAt);
  const locale = getInterfaceLanguage();
  const cards = (state.creditCards ?? []).filter(card => card.active !== false);
  const dateLabel = value => formatHubDate(value, locale);
  const activeTab = selectedTab || "overview";

  if (moduleId === "credit-assets") {
    const plans = state.financialWorkspace?.purchasePlans ?? [];
    const limit = cards.reduce((sum, card) => sum + (card.limitCents ?? 0), 0);
    const available = cards.reduce((sum, card) => sum + cardAvailableLimit(card, transactions), 0);
    const instalments = plans.flatMap(plan => (plan.transactionIds ?? [])
      .map(id => ({ plan, tx: transactions.find(item => item.id === id) }))
      .filter(item => item.tx && item.tx.status !== "confirmed" && item.tx.status !== "cancelled"))
      .sort((a, b) => String(a.tx.date || "9999-12-31").localeCompare(String(b.tx.date || "9999-12-31")));
    const statements = cards.map(card => {
      const statement = cardStatement(card, transactions, month);
      const cycle = cardCycleForDate(card, currentDate.slice(0, 7) + "-01");
      const close = new Date(cycle.closingDate + "T12:00:00");
      const due = new Date(cycle.dueDate + "T12:00:00");
      const best = new Date(close);
      best.setDate(best.getDate() + 1);
      return { card, statement, cycle, close, due, best, available: cardAvailableLimit(card, transactions) };
    });
    const outstandingTotal = statements.reduce((sum, item) => sum + (item.statement.outstandingCents ?? 0), 0);
    const instalmentTotal = instalments.reduce((sum, item) => sum + (item.tx.amountCents ?? 0), 0);
    const futureInstalments = instalments.filter(item => /^\d{4}-\d{2}-\d{2}$/.test(String(item.tx.date || "")) && item.tx.date >= currentDate);
    const overdueInstalments = instalments.filter(item => /^\d{4}-\d{2}-\d{2}$/.test(String(item.tx.date || "")) && item.tx.date < currentDate);
    const futureTotal = futureInstalments.reduce((sum, item) => sum + (item.tx.amountCents ?? 0), 0);
    const overdueTotal = overdueInstalments.reduce((sum, item) => sum + (item.tx.amountCents ?? 0), 0);
    const monthlyForecast = new Map();
    futureInstalments.forEach(item => {
      const key = item.tx.date.slice(0, 7);
      monthlyForecast.set(key, (monthlyForecast.get(key) ?? 0) + (item.tx.amountCents ?? 0));
    });
    const monthlyForecastEntries = [...monthlyForecast.entries()].sort(([a],[b]) => a.localeCompare(b)).slice(0, 6);
    const monthlyForecastMax = Math.max(0, ...monthlyForecastEntries.map(([, amount]) => amount));
    const monthlyForecastRows = monthlyForecastEntries.map(([key, amount]) => {
      const label = new Date(key + "-01T12:00:00").toLocaleDateString(locale, { month: "long", year: "numeric" });
      const count = futureInstalments.filter(item => item.tx.date.startsWith(key)).length;
      const width = monthlyForecastMax > 0 ? Math.max(3, Math.round(amount / monthlyForecastMax * 100)) : 0;
      return '<article class="hub-forecast-month"><span><strong>' + esc(label) + '</strong><small>' + count + ' scheduled payment' + (count === 1 ? '' : 's') + '</small></span><b>' + money(amount) + '</b><i><b style="width:' + width + '%"></b></i></article>';
    }).join("");
    const cardCards = statements.map(({ card, statement, cycle, due, best, available: free }) => {
      const used = Math.max(0, Math.min(100, card.limitCents ? 100 * (card.limitCents - free) / card.limitCents : 0));
      const count = instalments.filter(item => item.plan.cardId === card.id).length;
      return '<article class="hub-credit-card"><div class="hub-credit-face"><div class="hub-credit-brand"><b>MONETA</b><span>◈</span></div><span class="hub-credit-chip" aria-hidden="true"></span><div class="hub-credit-face-bottom"><span><small>' + esc(card.issuer || "CREDIT ACCOUNT") + '</small><strong>' + esc(card.name) + '</strong></span><span><small>AVAILABLE</small><b>' + money(free) + '</b></span></div></div>' +
        '<div class="hub-credit-info"><div><small>AVAILABLE LIMIT</small><strong>' + money(free) + '</strong><span>of ' + money(card.limitCents ?? 0) + '</span></div><div class="hub-credit-track"><i style="width:' + used + '%"></i></div><div class="hub-credit-meta"><span>Statement <b>' + money(statement.outstandingCents ?? 0) + '</b></span><span>Due <b>' + dateLabel(cycle.dueDate) + '</b></span><span>Instalments <b>' + count + '</b></span></div><div class="hub-credit-actions"><button type="button" data-quick="card-purchase" data-id="' + esc(card.id) + '">＋ Purchase</button><button type="button" data-quick="card-payment" data-id="' + esc(card.id) + '">Pay statement</button><button type="button" data-installment-card="' + esc(card.id) + '">Plan instalments</button></div></div></article>';
    }).join("");
    const statementRows = statements.map(({ card, statement, cycle, close, due, best }) =>
      financeRow({
        mark: "▣",
        title: esc(card.name),
        detail: (currentDate <= cycle.closingDate ? "Current statement" : "Next statement") + " · Closes " + dateLabel(cycle.closingDate) + " · Best day " + dateLabel(best.toISOString().slice(0, 10)),
        amount: money(statement.outstandingCents ?? 0),
        action: '<button type="button" data-quick="card-payment" data-id="' + esc(card.id) + '">Pay</button>'
      })).join("");
    const instalmentRows = instalments.slice(0, 10).map(({ plan, tx }) =>
      financeRow({
        mark: "↻",
        tone: "hub-mark-violet",
        title: esc(plan.description || "Card purchase"),
        detail: esc(cards.find(card => card.id === plan.cardId)?.name || "Credit card") + " · Instalment " + esc(tx.installmentNumber) + " of " + esc(tx.installmentCount),
        amount: money(tx.amountCents ?? 0),
        date: dateLabel(tx.date)
      })).join("");
    const forecastRows = instalments.slice(0, 8).map(({ plan, tx }) =>
      financeRow({
        mark: "⌁",
        tone: "hub-mark-orange",
        title: esc(plan.description || "Scheduled card payment"),
        detail: dateLabel(tx.date) + " · Recorded instalment, not an estimated purchase",
        amount: money(tx.amountCents ?? 0)
      })).join("");
    const cardActivity = transactions.filter(tx => tx.cardId && tx.status === "confirmed")
      .slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).slice(0, 8)
      .map(tx => financeRow({
        mark: tx.cardPayment ? "↓" : "▣",
        tone: tx.cardPayment ? "hub-mark-green" : "hub-mark-blue",
        title: esc(tx.description || (tx.cardPayment ? "Statement payment" : "Card activity")),
        detail: dateLabel(tx.date) + " · " + (tx.cardPayment ? "Statement payment" : "Confirmed purchase"),
        amount: money(tx.amountCents ?? 0)
      })).join("");
    const tabs = tabBar([["overview", "Overview"], ["statements", "Statements"], ["instalments", "Instalments"], ["forecast", "Smart forecast"], ["activity", "Activity"], ["tools", "Tools"], ["records", "All records"]], activeTab, "Card tools");
    let content = "";
    if (activeTab === "tools") {
      const chargeActions = cards.map(card => '<article class="hub-tool-row"><span><strong>' + esc(card.name) + '</strong><small>Apply recorded card finance charges without duplicating purchases.</small></span><button type="button" data-apply-card-charges="' + esc(card.id) + '">Apply charges</button></article>').join("");
      content = '<div class="hub-tool-grid"><section class="hub-content-panel">' + panelHeader("DEBT PLANNING", "Debt repayment simulator", "Compare an additional monthly payment against the saved debt portfolio. This simulation does not change balances.") +
        '<div class="hub-tool-form"><label>Extra monthly payment<input id="debt-extra-payment" type="number" min="0" step="0.01" value="0"></label><label>Repayment strategy<select id="debt-strategy"><option value="avalanche">Highest interest first</option><option value="snowball">Smallest balance first</option></select></label><button type="button" data-simulate-debt>Run simulation</button></div><div id="debt-simulation-result" class="hub-tool-result" aria-live="polite"></div></section>' +
        '<section class="hub-content-panel">' + panelHeader("CARD MAINTENANCE", "Finance charges", "Apply charges only when they are supported by your actual card statement.") +
        (chargeActions || emptyState("No active cards", "Add a card before recording finance charges.")) + '</section></div>';
    } else if (activeTab === "statements") {
      content = '<section class="hub-content-panel">' + panelHeader("BILLING CYCLES", "Statements and payment dates", "Current statement amounts, closing dates, payment deadlines and best day to buy.") +
        (statementRows || emptyState("No statements yet", "Add a credit card to see its billing cycle.", '<button type="button" data-add="credit-assets">Add a card ↗</button>')) + '</section>';
    } else if (activeTab === "instalments") {
      content = '<section class="hub-content-panel">' + panelHeader("PURCHASE PLANS", "Remaining instalments", "Only payments still awaiting confirmation are included.") +
        (instalmentRows || emptyState("No remaining instalments", "When you create a card purchase plan, each scheduled payment appears here.", '<button type="button" data-hub-tab="forecast">Open smart forecast ↗</button>')) + '</section>';
    } else if (activeTab === "forecast") {
      content = '<section class="hub-feature-panel hub-feature-forecast"><div><p class="bank-eyebrow">RECORDED FUTURE OBLIGATIONS</p><h3>Your upcoming card commitments</h3><p>Projection based on recorded instalment plans. It does not invent unrecorded purchases or replace the issuer statement.</p><strong>' + money(instalmentTotal) + '</strong><small>Total remaining instalments</small><div class="hub-forecast-summary"><span>Upcoming <b>' + money(futureTotal) + '</b></span><span>Past due <b>' + money(overdueTotal) + '</b></span></div></div><div class="hub-feature-visual" aria-hidden="true">⌁</div></section>' +
        '<section class="hub-content-panel">' + panelHeader("MONTH-BY-MONTH VIEW", "Expected instalment schedule", "Only saved card instalment plans with a due date are included.") +
        (monthlyForecastRows || emptyState("No future instalments scheduled", "Add a card purchase plan with instalment dates to build this forecast.")) + '</section>' +
        '<section class="hub-content-panel">' + panelHeader("KNOWN OBLIGATIONS", "Individual instalments", "Review each saved payment, its card and scheduled date.") +
        (forecastRows || emptyState("Nothing scheduled yet", "Recorded future instalments will appear here.")) + '</section>';
    } else if (activeTab === "activity") {
      content = '<section class="hub-content-panel">' + panelHeader("CARD LEDGER", "Recent card activity", "Confirmed purchases and statement payments.") +
        (cardActivity || emptyState("No card activity yet", "Confirmed purchases and payments will appear here.")) + '</section>';
    } else {
      content = kpis([
        { label: "TOTAL CREDIT LIMIT", value: money(limit), note: cards.length + " active cards" },
        { label: "AVAILABLE CREDIT", value: money(available), note: "Across active cards" },
        { label: "OPEN STATEMENTS", value: money(outstandingTotal), note: "Current statement balances" },
        { label: "REMAINING INSTALMENTS", value: instalments.length, note: money(instalmentTotal) + " scheduled" }
      ]) +
      '<section class="hub-content-panel">' + panelHeader("YOUR CARDS", "Credit cards", "Purchases, payments and billing cycles, together.", '<button type="button" data-add="credit-assets">＋ Add card</button>') +
      '<div class="hub-credit-grid">' + (cardCards || emptyState("No cards added yet", "Add a card to track limits, statements and instalments.", '<button type="button" data-add="credit-assets">Add your first card ↗</button>')) + '</div></section>' +
      '<div class="hub-dual-shortcuts"><button type="button" data-hub-tab="statements"><span>▤</span><b>Statements</b><small>Closing dates and payment deadlines</small></button><button type="button" data-hub-tab="forecast"><span>⌁</span><b>Smart forecast</b><small>Recorded future card obligations</small></button></div>';
    }
    return '<section class="moneta-financial-hub hub-cards">' +
      hero("cards", "CARDS / CREDIT CENTRE", "Every card. Every date. One view.", "Statements, instalments, activity and upcoming commitments, together.", '<button type="button" data-add="credit-assets">＋ Add card</button><button type="button" data-hub-tab="statements">View statements ↗</button>') +
      tabs + content + '</section>';
  }

  if (moduleId === "vault") {
    const activeAccounts = accounts;
    const reserves = activeAccounts.filter(account => ["savings", "reserve"].includes(account.type));
    const totalBalance = activeAccounts.reduce((sum, account) => sum + (balances[account.id] ?? 0), 0);
    const confirmed = transactions.filter(tx => tx.status === "confirmed")
      .slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const rows = list => list.map(tx => financeRow({
      mark: tx.type === "income" ? "↙" : tx.type === "expense" ? "↗" : "⇄",
      tone: tx.type === "income" ? "hub-mark-green" : tx.type === "expense" ? "hub-mark-red" : "hub-mark-blue",
      title: esc(tx.description || (tx.type === "transfer" ? "Account transfer" : "Account movement")),
      detail: dateLabel(tx.date) + " · " + (tx.type === "income" ? "Money in" : tx.type === "expense" ? "Money out" : "Transfer"),
      amount: money(tx.amountCents ?? 0)
    })).join("");
    const accountRows = activeAccounts.slice(0, 8).map(account => financeRow({
      mark: ({ bank: "▤", cash: "◈", savings: "✳", reserve: "◇", other: "▣" })[account.type] || "▣",
      title: esc(account.name),
      detail: ({ bank: "Everyday account", cash: "Cash", savings: "Savings", reserve: "Reserve", other: "Account" })[account.type] || "Account",
      amount: money(balances[account.id] ?? 0)
    })).join("");
    const reserveRows = reserves.map(account => financeRow({
      mark: "◇",
      tone: "hub-mark-violet",
      title: esc(account.name),
      detail: account.type === "savings" ? "Savings account" : "Dedicated reserve",
      amount: money(balances[account.id] ?? 0)
    })).join("");
    const assets = state.assets ?? [];
    const assetTotal = assets.reduce((sum, asset) => sum + (asset.currentValueCents ?? 0), 0);
    const assetRows = assets.map(asset => financeRow({
      mark: "◇",
      tone: "hub-mark-blue",
      title: esc(asset.name || "Unnamed asset"),
      detail: esc(asset.kind || "Asset") + " · Acquired " + dateLabel(asset.acquiredAt),
      amount: money(asset.currentValueCents ?? 0),
      action: '<button type="button" data-revalue-asset="' + esc(asset.id) + '">Revalue</button>'
    })).join("");
    const tabs = tabBar([["overview", "Overview"], ["activity", "Activity"], ["reserves", "Savings & reserves"], ["assets", "Assets & property"], ["records", "All records"]], activeTab, "Account tools");
    let content = "";
    if (activeTab === "activity") {
      content = '<section class="hub-content-panel">' + panelHeader("ACCOUNT MOVEMENTS", "Recent activity", "Confirmed movements across your accounts.", '<button type="button" data-hub-destination="cashflow" data-hub-tab-target="statement">Full statement ↗</button>') +
        (rows(confirmed.filter(tx => tx.accountId || tx.destinationAccountId).slice(0, 8)) || emptyState("No account activity yet", "Confirmed income, expenses and transfers will appear here.")) + '</section>';
    } else if (activeTab === "records") {
      const accountRegister = activeAccounts.map(account => financeRow({
        mark: ({ bank: "▤", cash: "◈", savings: "✳", reserve: "◇", other: "▣" })[account.type] || "▣",
        title: esc(account.name),
        detail: ({ bank: "Bank account", cash: "Cash account", savings: "Savings account", reserve: "Dedicated reserve", other: "Account" })[account.type] || "Account",
        amount: money(balances[account.id] ?? 0)
      })).join("");
      const assetRegister = assets.map(asset => financeRow({
        mark: "◇",
        tone: "hub-mark-blue",
        title: esc(asset.name || "Unnamed asset"),
        detail: esc(asset.kind || "Asset") + " · Acquired " + dateLabel(asset.acquiredAt),
        amount: money(asset.currentValueCents ?? 0)
      })).join("");
      const cardRegister = cards.map(card => {
        const statement = cardStatement(card, transactions, month);
        return financeRow({
          mark: "▣",
          tone: "hub-mark-violet",
          title: esc(card.name),
          detail: esc(card.issuer || "Credit card") + " · Limit " + money(card.limitCents ?? 0),
          amount: money(statement.outstandingCents ?? 0)
        });
      }).join("");
      const transactionRegister = transactions.filter(tx => tx.status !== "cancelled")
        .slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
        .map(tx => financeRow({
          mark: tx.type === "income" ? "↙" : tx.type === "expense" ? "↗" : "⇄",
          tone: tx.type === "income" ? "hub-mark-green" : tx.type === "expense" ? "hub-mark-red" : "hub-mark-blue",
          title: esc(tx.description || (tx.type === "transfer" ? "Account transfer" : "Financial movement")),
          detail: dateLabel(tx.date) + " · " + (tx.status === "confirmed" ? "Confirmed" : "Pending") + " · " + (tx.type === "income" ? "Money in" : tx.type === "expense" ? "Money out" : "Transfer"),
          amount: money(tx.amountCents ?? 0)
        })).join("");
      const recordCount = activeAccounts.length + assets.length + cards.length + transactions.filter(tx => tx.status !== "cancelled").length;
      const hasRecords = Boolean(accountRegister || assetRegister || cardRegister || transactionRegister);
      content = '<section class="hub-record-register">' +
        '<header class="hub-record-register-heading"><div><p class="bank-eyebrow">ACCOUNTS / RECORD REGISTER</p><h3>Your financial records</h3><p>Real accounts, property, credit facilities and ledger movements. No tool catalogue.</p></div><div class="hub-record-register-actions"><span>' + recordCount + (recordCount === 1 ? ' record' : ' records') + '</span><button type="button" data-open-record-picker="vault">＋ New record</button></div></header>' +
        (hasRecords
          ? '<div class="hub-record-register-grid">' +
            (accountRegister ? '<section class="hub-content-panel">' + panelHeader("CASH & BANKING", "Accounts", activeAccounts.length + " active accounts") + accountRegister + '</section>' : '') +
            (assetRegister ? '<section class="hub-content-panel">' + panelHeader("PROPERTY", "Assets & property", assets.length + " recorded assets") + assetRegister + '</section>' : '') +
            (cardRegister ? '<section class="hub-content-panel">' + panelHeader("CREDIT FACILITIES", "Cards", cards.length + " active cards") + cardRegister + '</section>' : '') +
            (transactionRegister ? '<section class="hub-content-panel hub-record-register-wide">' + panelHeader("LEDGER", "Financial activity", transactions.filter(tx => tx.status !== "cancelled").length + " recorded movements", '<button type="button" data-hub-destination="cashflow" data-hub-tab-target="statement">Open statement ↗</button>') + transactionRegister + '</section>' : '') +
          '</div>'
          : '<section class="hub-content-panel">' + emptyState("Your register is ready", "Add an account, card or asset to begin. Confirmed and pending financial movements will appear here automatically.", '<button type="button" data-add="vault">＋ Add account</button><button type="button" data-add="credit-assets">＋ Add card</button><button type="button" data-add-asset="1">＋ Add asset</button>') + '</section>') +
        '</section>';
    } else if (activeTab === "reserves") {
      content = '<section class="hub-content-panel">' + panelHeader("SAVINGS POCKETS", "Your reserves", "Separate everyday cash from money set aside for later.", '<button type="button" data-add="vault">＋ Add reserve</button>') +
        (reserveRows || emptyState("No reserves yet", "Add a savings account or emergency reserve.", '<button type="button" data-add="vault">Create a reserve ↗</button>')) +
        '<div class="hub-inline-promo"><span>✳</span><div><b>Build a savings habit</b><small>Set a target and follow contributions in Savings.</small></div><button type="button" data-module="goals-projects">Open Savings ↗</button></div></section>';
    } else if (activeTab === "assets") {
      content = '<section class="hub-content-panel">' + panelHeader("PROPERTY & VALUABLES", "Assets", "Track property and other assets separately from cash and bank balances.", '<button type="button" data-add-asset="1">＋ Add asset</button>') +
        (assetRows || emptyState("No assets recorded", "Add property or valuables with a current value to include them in your financial picture.", '<button type="button" data-add-asset="1">Add an asset ↗</button>')) +
        '<div class="hub-inline-promo"><span>◈</span><div><b>Total recorded asset value</b><small>Kept separate from your available cash balance.</small></div><b>' + money(assetTotal) + '</b></div></section>';
    } else {
      const reserveTotal = reserves.reduce((sum, account) => sum + (balances[account.id] ?? 0), 0);
      content = kpis([
        { label: "CONFIRMED BALANCE", value: money(totalBalance), note: activeAccounts.length + " active accounts" },
        { label: "SAVINGS & RESERVES", value: money(reserveTotal), note: reserves.length + " reserve accounts" },
        { label: "ACTIVE CARDS", value: cards.length, note: "Cards linked to your finances" },
        { label: "CONFIRMED MOVEMENTS", value: confirmed.length, note: "Ledger entries" }
      ]) +
      '<div class="hub-dual-panel"><section class="hub-content-panel">' + panelHeader("YOUR MONEY", "Accounts", "Confirmed balances only. Forecasts are kept separate.", '<button type="button" data-add="vault">＋ Add</button>') +
      (accountRows || emptyState("No accounts yet", "Add a bank account, cash balance or savings reserve.", '<button type="button" data-add="vault">Create account ↗</button>')) + '</section>' +
      '<section class="hub-account-actions"><p class="bank-eyebrow">EVERYDAY BANKING</p><h3>Where do you want to go?</h3><button type="button" data-module="credit-assets"><span>▣</span><b>Cards</b><small>Statements, instalments and limits</small><i>↗</i></button><button type="button" data-module="cashflow"><span>⇄</span><b>Transfers & activity</b><small>Move money and review movements</small><i>↗</i></button><button type="button" data-module="commitments"><span>▤</span><b>Payments</b><small>Bills and recurring expenses</small><i>↗</i></button><button type="button" data-hub-tab="assets"><span>◇</span><b>Assets & property</b><small>Valuables and recorded asset value</small><i>↗</i></button></section></div>';
    }
    return '<section class="moneta-financial-hub hub-accounts">' +
      hero("accounts", "ACCOUNTS / YOUR MONEY", "Your money, organised.", "Everyday accounts, savings reserves and connected banking activity.", '<button type="button" data-add="vault">＋ Add account</button><button type="button" data-add="cashflow" data-transaction-type="transfer">↗ New transfer</button>') +
      tabs + content + '</section>';
  }

  if (moduleId === "cashflow") {
    const confirmed = transactions.filter(tx => tx.status === "confirmed").slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const transfers = confirmed.filter(tx => tx.type === "transfer");
    const income = confirmed.filter(tx => tx.type === "income");
    const expenses = confirmed.filter(tx => tx.type === "expense");
    const rows = list => list.slice(0, 10).map(tx => financeRow({
      mark: tx.type === "income" ? "↙" : tx.type === "expense" ? "↗" : "⇄",
      tone: tx.type === "income" ? "hub-mark-green" : tx.type === "expense" ? "hub-mark-red" : "hub-mark-blue",
      title: esc(tx.description || (tx.type === "transfer" ? "Account transfer" : "Financial movement")),
      detail: dateLabel(tx.date) + " · " + (tx.type === "income" ? "Money in" : tx.type === "expense" ? "Money out" : "Transfer"),
      amount: (tx.type === "income" ? "+" : tx.type === "expense" ? "−" : "") + money(tx.amountCents ?? 0)
    })).join("");
    const tabs = tabBar([["activity", "All activity"], ["transfers", "Transfers"], ["statement", "Statement"], ["records", "All records"]], activeTab, "Activity tools");
    let content = "";
    if (activeTab === "transfers") {
      content = '<section class="hub-content-panel">' + panelHeader("BETWEEN YOUR ACCOUNTS", "Transfers", "Internal transfers are separate from income and expenses.", '<button type="button" data-add="cashflow" data-transaction-type="transfer">＋ Transfer</button>') +
        (rows(transfers) || emptyState("No confirmed transfers", "Transfers between your own accounts will appear here.")) + '</section>';
    } else if (activeTab === "statement") {
      content = '<section class="hub-statement-wrap">' + renderStatementPage() + '</section>';
    } else {
      content = kpis([
        { label: "MONEY IN", value: money(income.reduce((sum, tx) => sum + (tx.amountCents ?? 0), 0)), note: income.length + " confirmed entries" },
        { label: "MONEY OUT", value: money(expenses.reduce((sum, tx) => sum + (tx.amountCents ?? 0), 0)), note: expenses.length + " confirmed entries" },
        { label: "TRANSFERS", value: transfers.length, note: "Internal movements" },
        { label: "CONFIRMED MOVEMENTS", value: confirmed.length, note: "Ledger entries" }
      ]) +
      '<section class="hub-content-panel">' + panelHeader("RECENT MOVEMENTS", "Activity", "Confirmed transactions, with transfers kept separate.", '<button type="button" data-hub-tab="statement">Full statement ↗</button>') +
      (rows(confirmed) || emptyState("No activity yet", "Confirmed income, expenses and transfers will appear here.")) + '</section>' +
      quickActions([
        { attrs: 'data-add="cashflow" data-transaction-type="income"', label: "＋ Add income" },
        { attrs: 'data-add="cashflow" data-transaction-type="expense"', label: "− Add expense" },
        { attrs: 'data-add="cashflow" data-transaction-type="transfer"', label: "⇄ New transfer" }
      ]);
    }
    return '<section class="moneta-financial-hub hub-activity">' +
      hero("activity", "ACTIVITY / MONEY MOVEMENT", "Every movement has a place.", "Review confirmed transactions, separate internal transfers and open your full statement.", '<button type="button" data-add="cashflow" data-transaction-type="transfer">↗ New transfer</button><button type="button" data-hub-tab="statement">Open statement</button>') +
      tabs + content + '</section>';
  }

  if (["commitments", "routines", "calendar"].includes(moduleId)) {
    const commitments = (state.commitments ?? []).filter(item => item.status !== "cancelled").slice().sort((a, b) => String(a.dueDate || "9999-12-31").localeCompare(String(b.dueDate || "9999-12-31")));
    const unpaid = commitments.filter(item => item.status !== "paid");
    const paid = commitments.filter(item => item.status === "paid");
    const recurring = (state.recurrenceRules ?? []).filter(item => item.active !== false);
    const subscriptions = (state.financialWorkspace?.subscriptions ?? []).filter(item => item.status === "active");
    const events = [
      ...unpaid.map(item => ({ date: item.dueDate, name: item.name, amountCents: item.amountCents, kind: "Payment" })),
      ...(state.incomeOccurrences ?? []).filter(item => !["received", "cancelled"].includes(item.status)).map(item => ({ date: item.expectedDate, name: (state.incomeSources ?? []).find(source => source.id === item.sourceId)?.name || item.description || "Expected income", amountCents: item.amountCents, kind: "Expected income" }))
    ].filter(item => /^\d{4}-\d{2}-\d{2}$/.test(String(item.date || ""))).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const paymentRows = unpaid.slice(0, 8).map(item => financeRow({
      date: dateLabel(item.dueDate),
      title: esc(item.name),
      detail: esc(item.status || "Upcoming payment"),
      amount: money(item.amountCents ?? 0),
      action: '<button type="button" data-quick="commitment" data-id="' + esc(item.id) + '">Pay</button>'
    })).join("");
    const recurringRows = recurring.slice(0, 8).map(item => financeRow({
      mark: "↻",
      tone: "hub-mark-violet",
      title: esc(item.name),
      detail: (item.type === "income" ? "Recurring income" : "Recurring expense") + " · " + esc(item.frequency || "Frequency not set"),
      amount: money(item.amountCents ?? 0)
    })).join("");
    const subscriptionRows = subscriptions.slice(0, 5).map(item => financeRow({
      mark: "◷",
      tone: "hub-mark-orange",
      title: esc(item.name),
      detail: "Subscription · " + esc(item.frequency || "Recurring"),
      amount: money(item.amountCents ?? 0),
      action: '<button type="button" data-quick="subscription-payment" data-id="' + esc(item.id) + '">Record payment</button>'
    })).join("");
    const eventRows = events.slice(0, 10).map(item => financeRow({
      date: dateLabel(item.date),
      title: esc(item.name),
      detail: esc(item.kind),
      amount: money(item.amountCents ?? 0)
    })).join("");
    const paidRows = paid.slice(0, 8).map(item => financeRow({
      date: dateLabel(item.paidAt || item.dueDate),
      title: esc(item.name),
      detail: "Paid commitment",
      amount: money(item.amountCents ?? 0)
    })).join("");
    const tabs = tabBar([["overview", "Overview"], ["upcoming", "Upcoming"], ["recurring", "Recurring"], ["calendar", "Calendar"], ["history", "Payment history"], ["tools", "Tools"], ["records", "All records"]], activeTab, "Payment tools");
    let content = "";
    if (activeTab === "tools") {
      content = '<div class="hub-tool-grid"><section class="hub-content-panel">' + panelHeader("UTILITY TRACKING", "Meter readings", "Record water, electricity or gas readings and reconcile the measured consumption.") +
        '<div class="hub-tool-actions"><button type="button" data-record-meter>＋ Record meter reading</button><button type="button" data-rollover-bills>Review overdue utility bills</button></div><p id="meter-action-result" class="hub-tool-result" aria-live="polite"></p></section>' +
        '<section class="hub-content-panel">' + panelHeader("RECURRING SCHEDULE", "Generate due occurrences", "Create pending entries from active recurrence rules through today. No forecast is marked as confirmed.") +
        '<input type="hidden" id="recurrence-through-date" value="' + esc(currentDate) + '"><button type="button" data-generate-due-recurrences>Generate due occurrences</button><p id="recurrence-generation-result" class="hub-tool-result" aria-live="polite"></p></section></div>';
    } else if (activeTab === "upcoming") {
      content = '<section class="hub-content-panel">' + panelHeader("OPEN COMMITMENTS", "Upcoming payments", "Track due dates and record payments.", '<button type="button" data-add="commitments">＋ Add payment</button>') +
        (paymentRows || emptyState("No upcoming payments", "Add a bill or commitment to keep its due date visible.", '<button type="button" data-add="commitments">Add a payment ↗</button>')) + '</section>';
    } else if (activeTab === "recurring") {
      content = '<section class="hub-content-panel">' + panelHeader("PREDICTABLE MOVEMENTS", "Recurring payments and income", "Subscriptions and recurring rules in one list.", '<button type="button" data-add="routines">＋ Add recurring</button>') +
        (recurringRows + subscriptionRows || emptyState("No recurring items", "Add a rule or subscription to plan predictable movements.", '<button type="button" data-add="routines">Add recurring item ↗</button>')) + '</section>';
    } else if (activeTab === "calendar") {
      content = '<section class="hub-content-panel">' + panelHeader("FINANCIAL CALENDAR", "What is coming up", "Commitments and expected income, clearly labelled as forecasts.") +
        (eventRows || emptyState("No upcoming events", "Due dates and expected income will appear here.")) + '</section>';
    } else if (activeTab === "history") {
      content = '<section class="hub-content-panel">' + panelHeader("COMPLETED PAYMENTS", "Payment history", "Commitments marked as paid.") +
        (paidRows || emptyState("No paid commitments recorded", "Completed payments will appear here.")) + '</section>';
    } else {
      content = kpis([
        { label: "OPEN COMMITMENTS", value: money(unpaid.reduce((sum, item) => sum + (item.amountCents ?? 0), 0)), note: unpaid.length + " payments still open" },
        { label: "RECURRING RULES", value: recurring.length, note: "Regular movements" },
        { label: "ACTIVE SUBSCRIPTIONS", value: subscriptions.length, note: "Tracked services" },
        { label: "NEXT DUE DATE", value: unpaid.length ? dateLabel(unpaid[0].dueDate) : "—", note: unpaid.length ? esc(unpaid[0].name) : "No payment scheduled" }
      ]) +
      '<div class="hub-dual-panel"><section class="hub-content-panel">' + panelHeader("COMING UP", "Next payments", "Bills and commitments approaching their due dates.", '<button type="button" data-hub-tab="upcoming">View all ↗</button>') +
      (paymentRows || emptyState("Nothing due is recorded", "Payments you add will appear here.", '<button type="button" data-add="commitments">Add payment ↗</button>')) + '</section><section class="hub-content-panel">' +
      panelHeader("REPEATING MOVEMENTS", "Recurring", "Subscriptions and regular income or expenses.", '<button type="button" data-hub-tab="recurring">View all ↗</button>') +
      (recurringRows + subscriptionRows || emptyState("No recurring rules yet", "Keep subscriptions and predictable expenses together.", '<button type="button" data-add="routines">Add recurring ↗</button>')) + '</section></div>' +
      quickActions([
        { attrs: 'data-add="commitments"', label: "＋ New payment" },
        { attrs: 'data-add="routines"', label: "↻ Add recurring" },
        { attrs: 'data-hub-tab="calendar"', label: "Open calendar" }
      ]);
    }
    return '<section class="moneta-financial-hub hub-payments">' +
      hero("payments", "PAYMENTS / BILLS & ROUTINES", "Stay ahead of every due date.", "Upcoming bills, recurring movements, subscriptions and payment history in one centre.", '<button type="button" data-add="commitments">＋ Add payment</button><button type="button" data-add="routines">↻ Add recurring</button>') +
      tabs + content + '</section>';
  }

  if (moduleId === "goals-projects") {
    const goals = (state.goals ?? []).filter(goal => goal.status !== "archived");
    const projects = state.projects ?? [];
    const reserves = accounts.filter(account => ["reserve", "savings"].includes(account.type));
    const goalRows = goals.map(goal => {
      const progress = goalProgress(goal, transactions);
      const pct = Math.round(progress.ratio * 100);
      return '<article class="hub-goal-row"><div><span><strong>' + esc(goal.name) + '</strong><small>' + money(progress.contributedCents) + ' saved of ' + money(goal.targetCents) + '</small></span><b>' + pct + '%</b></div><i><b style="width:' + pct + '%"></b></i><button type="button" data-quick="goal" data-id="' + esc(goal.id) + '">＋ Add money</button></article>';
    }).join("");
    const projectRows = projects.map(project => {
      const usage = projectUsage(project, state.transactions);
      return financeRow({
        mark: "✳",
        tone: "hub-mark-violet",
        title: esc(project.name),
        detail: money(usage.spentCents) + " used · " + money(usage.remainingCents) + " remaining",
        amount: money(project.budgetCents ?? 0),
        action: '<button type="button" data-project-expense="' + esc(project.id) + '">Add expense</button>'
      });
    }).join("");
    const reserveRows = reserves.map(account => financeRow({
      mark: "◇",
      tone: "hub-mark-green",
      title: esc(account.name),
      detail: account.type === "savings" ? "Savings account" : "Dedicated reserve",
      amount: money(balances[account.id] ?? 0)
    })).join("");
    const tabs = tabBar([["goals", "Goals"], ["projects", "Projects"], ["reserves", "Reserves"], ["records", "All records"]], activeTab, "Savings tools");
    let content = "";
    if (activeTab === "projects") {
      content = '<section class="hub-content-panel">' + panelHeader("PURPOSEFUL SPENDING", "Projects", "Track project budgets and record expenses against each plan.", '<button type="button" data-add-project="1">＋ New project</button>') +
        (projectRows || emptyState("No projects yet", "Create a project when you need to reserve money for a defined plan.", '<button type="button" data-add-project="1">Start a project ↗</button>')) + '</section>';
    } else if (activeTab === "reserves") {
      content = '<section class="hub-content-panel">' + panelHeader("SAVINGS ACCOUNTS", "Reserves", "Dedicated balances kept separate from everyday money.", '<button type="button" data-add="vault">＋ Add reserve</button>') +
        (reserveRows || emptyState("No reserves yet", "Create a savings or reserve account in Accounts.", '<button type="button" data-module="vault">Open Accounts ↗</button>')) + '</section>';
    } else {
      content = kpis([
        { label: "ACTIVE GOALS", value: goals.length, note: "Targets you are building towards" },
        { label: "GOAL TARGETS", value: money(goals.reduce((sum, goal) => sum + (goal.targetCents ?? 0), 0)), note: "Combined target value" },
        { label: "PROJECTS", value: projects.length, note: "Planned spending initiatives" },
        { label: "RESERVE BALANCE", value: money(reserves.reduce((sum, account) => sum + (balances[account.id] ?? 0), 0)), note: reserves.length + " reserve accounts" }
      ]) +
      '<section class="hub-content-panel">' + panelHeader("LONG-TERM MONEY", "Your savings goals", "Follow the progress of every target and add contributions.", '<button type="button" data-add="goals-projects">＋ New goal</button>') +
      (goalRows || emptyState("No active goals", "Set a target and deadline to make progress visible.", '<button type="button" data-add="goals-projects">Create a goal ↗</button>')) + '</section>' +
      quickActions([
        { attrs: 'data-hub-tab="projects"', label: "Manage projects ↗" },
        { attrs: 'data-hub-tab="reserves"', label: "View reserves ↗" },
        { attrs: 'data-module="intelligence"', label: "Review forecast ↗" }
      ]);
    }
    return '<section class="moneta-financial-hub hub-savings">' +
      hero("savings", "SAVINGS / GOALS & PROJECTS", "Give your money a destination.", "Goals, dedicated reserves and projects, connected to your real account balances.", '<button type="button" data-add="goals-projects">＋ Create goal</button><button type="button" data-module="vault">View accounts ↗</button>') +
      tabs + content + '</section>';
  }

  if (moduleId === "income-work" || moduleId === "occasional-income") {
    const sources = (state.incomeSources ?? []).filter(source => source.active !== false);
    const forecasts = (state.incomeOccurrences ?? []).filter(item => !["received", "cancelled"].includes(item.status))
      .slice().sort((a, b) => String(a.expectedDate || "9999-12-31").localeCompare(String(b.expectedDate || "9999-12-31")));
    const received = transactions.filter(tx => tx.type === "income" && tx.status === "confirmed").slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const forecastTotal = forecasts.reduce((sum, item) => sum + (item.amountCents ?? 0), 0);
    const sourceRows = sources.slice(0, 10).map(source => financeRow({
      mark: "↙",
      tone: "hub-mark-green",
      title: esc(source.name),
      detail: esc(source.kind || source.type || "Income source"),
      amount: source.expectedAmountCents ? money(source.expectedAmountCents) : "—"
    })).join("");
    const forecastRows = forecasts.slice(0, 10).map(item => financeRow({
      date: dateLabel(item.expectedDate),
      title: esc(sources.find(source => source.id === item.sourceId)?.name || item.description || "Expected income"),
      detail: "Forecast · not included in confirmed balance",
      amount: money(item.amountCents ?? 0)
    })).join("");
    const receivedRows = received.slice(0, 10).map(tx => financeRow({
      date: dateLabel(tx.date),
      title: esc(tx.description || "Income received"),
      detail: "Confirmed income",
      amount: "+" + money(tx.amountCents ?? 0)
    })).join("");
    const tabs = tabBar([["overview", "Overview"], ["sources", "Income sources"], ["forecast", "Expected income"], ["history", "Received"], ["records", "All records"]], activeTab, "Income tools");
    let content = "";
    if (activeTab === "sources") {
      content = '<section class="hub-content-panel">' + panelHeader("WHERE MONEY COMES FROM", "Income sources", "Employment, freelance work and other income streams.", '<button type="button" data-add="income-work">＋ Add source</button>') +
        (sourceRows || emptyState("No income sources yet", "Add a source to organise recurring or occasional income.", '<button type="button" data-add="income-work">Add income source ↗</button>')) + '</section>';
    } else if (activeTab === "forecast") {
      content = '<section class="hub-feature-panel hub-feature-income"><div><p class="bank-eyebrow">EXPECTED, NOT CONFIRMED</p><h3>Upcoming income</h3><p>Forecasts help with planning, but they do not increase confirmed account balances.</p><strong>' + money(forecastTotal) + '</strong><small>' + forecasts.length + ' expected entries</small></div><div class="hub-feature-visual" aria-hidden="true">↙</div></section><section class="hub-content-panel">' +
        (forecastRows || emptyState("No income forecasts", "Add an expected payment and date to see it here.", '<button type="button" data-add="occasional-income">Add a forecast ↗</button>')) + '</section>';
    } else if (activeTab === "history") {
      content = '<section class="hub-content-panel">' + panelHeader("LEDGER", "Income received", "Confirmed income entries already recorded in your ledger.") +
        (receivedRows || emptyState("No confirmed income yet", "Income recorded and confirmed will appear here.")) + '</section>';
    } else {
      content = kpis([
        { label: "INCOME SOURCES", value: sources.length, note: "Active sources" },
        { label: "EXPECTED INCOME", value: money(forecastTotal), note: "Forecast only" },
        { label: "EXPECTED ENTRIES", value: forecasts.length, note: "Awaiting confirmation" },
        { label: "RECEIVED THIS MONTH", value: money(received.filter(tx => tx.date?.startsWith(month)).reduce((sum, tx) => sum + (tx.amountCents ?? 0), 0)), note: "Confirmed ledger entries" }
      ]) +
      '<div class="hub-dual-panel"><section class="hub-content-panel">' + panelHeader("INCOME SOURCES", "Where it comes from", "Employment and other income streams.", '<button type="button" data-hub-tab="sources">Manage ↗</button>') +
      (sourceRows || emptyState("Add your first source", "Organise work and other income.", '<button type="button" data-add="income-work">Add source ↗</button>')) + '</section><section class="hub-content-panel">' +
      panelHeader("UPCOMING", "Expected income", "Forecast entries stay separate from confirmed balances.", '<button type="button" data-hub-tab="forecast">View all ↗</button>') +
      (forecastRows || emptyState("No forecasts yet", "Record expected income to plan ahead.", '<button type="button" data-add="occasional-income">Add forecast ↗</button>')) + '</section></div>';
    }
    return '<section class="moneta-financial-hub hub-income">' +
      hero("income", "INCOME / SOURCES & FORECASTS", "Know what comes in, and when.", "Keep income sources, expected payments and confirmed receipts clearly separated.", '<button type="button" data-add="income-work">＋ Add income source</button><button type="button" data-add="occasional-income">Add forecast ↗</button>') +
      tabs + content + '</section>';
  }

  if (moduleId === "intelligence") {
    const current = transactions.filter(tx => tx.status === "confirmed" && tx.date?.startsWith(month));
    const income = current.filter(tx => tx.type === "income").reduce((sum, tx) => sum + (tx.amountCents ?? 0), 0);
    const expense = current.filter(tx => tx.type === "expense").reduce((sum, tx) => sum + (tx.amountCents ?? 0), 0);
    const expectedIncome = (state.incomeOccurrences ?? []).filter(item => !["received", "cancelled"].includes(item.status)).reduce((sum, item) => sum + (item.amountCents ?? 0), 0);
    const expectedBills = (state.commitments ?? []).filter(item => !["paid", "cancelled"].includes(item.status)).reduce((sum, item) => sum + (item.amountCents ?? 0), 0);
    const categoryTotals = new Map();
    current.filter(tx => tx.type === "expense").forEach(tx => categoryTotals.set(tx.categoryId || "uncategorised", (categoryTotals.get(tx.categoryId || "uncategorised") || 0) + (tx.amountCents ?? 0)));
    const categoryRows = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([category, amount]) => financeRow({
      mark: "◒",
      tone: "hub-mark-violet",
      title: esc(category),
      detail: "Confirmed spending this month",
      amount: money(amount)
    })).join("");
    const tabs = tabBar([["overview", "Overview"], ["spending", "Spending"], ["forecast", "Forecast"], ["records", "All records"]], activeTab, "Insight tools");
    let content = "";
    if (activeTab === "spending") {
      content = '<section class="hub-content-panel">' + panelHeader("WHERE IT GOES", "Spending by category", "Based on confirmed expenses in the selected month.") +
        (categoryRows || emptyState("No spending categories yet", "Confirmed expenses will create this breakdown.")) + '</section>';
    } else if (activeTab === "forecast") {
      const assumptions = state.financialWorkspace?.budgetScenarioAssumptions ?? {};
      const scenario = assumptions.moderate ?? { incomePercent: 0, variablePercent: 0 };
      const horizon = Number(state.financialWorkspace?.settings?.forecastMonths ?? 6);
      content = '<section class="hub-content-panel">' + panelHeader("EXPECTED ACTIVITY", "Planning outlook", "Forecast values are not included in confirmed balances.") +
        kpis([
          { label: "EXPECTED INCOME", value: money(expectedIncome), note: "Awaiting receipt" },
          { label: "UPCOMING BILLS", value: money(expectedBills), note: "Open commitments" }
        ]) + '<div class="hub-inline-promo"><span>⌁</span><div><b>Keep forecasts grounded</b><small>Only saved expected income and open commitments are included.</small></div><button type="button" data-module="commitments">Payments ↗</button></div></section>' +
        '<section class="hub-content-panel">' + panelHeader("SCENARIO ANALYSIS", "Forecast and stress test", "Adjust assumptions and calculate a projection without changing confirmed balances.") +
        '<div class="hub-tool-form"><label>Forecast horizon<select id="forecast-horizon">' + [3,6,12,18,24,36].map(value => '<option value="' + value + '"' + (value === horizon ? ' selected' : '') + '>' + value + ' months</option>').join("") + '</select></label><label>Scenario<select id="forecast-scenario"><option value="conservative">Conservative</option><option value="moderate" selected>Moderate</option><option value="optimistic">Optimistic</option></select></label><label>Income change (%)<input id="forecast-income" type="number" step="any" value="' + Number(scenario.incomePercent ?? 0) + '"></label><label>Expense change (%)<input id="forecast-expense" type="number" step="any" value="' + Number(scenario.variablePercent ?? 0) + '"></label><button type="button" data-calculate-forecast>Calculate projection</button></div><div id="forecast-result" class="hub-tool-result" aria-live="polite"><span>Choose assumptions and run the projection.</span></div></section>';
    } else {
      content = kpis([
        { label: "CONFIRMED INCOME", value: money(income), note: month },
        { label: "CONFIRMED SPENDING", value: money(expense), note: month },
        { label: "NET MOVEMENT", value: money(income - expense), note: "Income less expenses" },
        { label: "RECORDED ENTRIES", value: current.length, note: "Confirmed this month" }
      ]) +
      '<div class="hub-dual-panel"><section class="hub-content-panel">' + panelHeader("SPENDING PATTERNS", "Where money goes", "Largest expense categories this month.", '<button type="button" data-hub-tab="spending">Explore ↗</button>') +
      (categoryRows || emptyState("No spending recorded", "Category insights appear after confirmed expenses.")) + '</section><section class="hub-content-panel">' +
      panelHeader("WHAT COMES NEXT", "Planning outlook", "Expected income and upcoming commitments.", '<button type="button" data-hub-tab="forecast">View forecast ↗</button>') +
      kpis([{ label: "EXPECTED INCOME", value: money(expectedIncome), note: "Forecast" }, { label: "UPCOMING BILLS", value: money(expectedBills), note: "Open commitments" }]) + '</section></div>';
    }
    return '<section class="moneta-financial-hub hub-insights">' +
      hero("insights", "INSIGHTS / FINANCIAL PICTURE", "See the pattern behind your money.", "Trends built from confirmed transactions, with future expectations kept separate.", '<button type="button" data-module="cashflow">Review activity ↗</button><button type="button" data-module="budget">Open planning</button>') +
      tabs + content + '</section>';
  }

  if (moduleId === "financial-protection") {
    const intelligence = buildFinancialIntelligence(state, { asOf: currentDate, month, forecastMonths: state.financialWorkspace?.settings?.forecastMonths ?? 6 });
    const plans = intelligence.protectionPlans ?? [];
    const planRows = plans.map(plan => financeRow({
      mark: "◇",
      tone: "hub-mark-green",
      title: esc(plan.name),
      detail: esc(plan.recommendedStatus) + " · Coverage " + (plan.coverageMonths === null ? "not established" : plan.coverageMonths.toFixed(1) + " months"),
      amount: "Gap " + money(plan.recommendedGapCents ?? 0)
    })).join("");
    const tabs = tabBar([["coverage", "Coverage"], ["emergency", "Emergency fund"], ["records", "All records"]], activeTab, "Protection tools");
    const content = activeTab === "emergency"
      ? '<section class="hub-feature-panel hub-feature-protection"><div><p class="bank-eyebrow">FINANCIAL RESILIENCE</p><h3>Emergency coverage</h3><p>Use your saved savings and reserve accounts to understand how much time your essentials are covered.</p><strong>' + (plans.length ? plans.map(plan => plan.coverageMonths === null ? "—" : plan.coverageMonths.toFixed(1) + " mo").join(" · ") : "—") + '</strong><small>Coverage based on saved figures</small></div><div class="hub-feature-visual" aria-hidden="true">◇</div></section><section class="hub-content-panel">' + (planRows || emptyState("No protection plans", "Add your emergency target and coverage assumptions.", '<button type="button" data-add="financial-protection">Add a plan ↗</button>')) + '</section>'
      : '<section class="hub-content-panel">' + panelHeader("PROTECTION REVIEW", "Your financial safeguards", "Review emergency coverage targets and any identified funding gaps.", '<button type="button" data-add="financial-protection">＋ Add plan</button>') +
        (planRows || emptyState("No protection plans yet", "Set a reserve target and review the gap between your current reserve and desired cover.", '<button type="button" data-add="financial-protection">Create a protection plan ↗</button>')) + '</section>';
    return '<section class="moneta-financial-hub hub-protection">' +
      hero("protection", "PROTECTION / FINANCIAL RESILIENCE", "Protect the foundations first.", "Emergency reserves and financial safeguards, linked to the balances you have actually recorded.", '<button type="button" data-add="financial-protection">＋ Add protection plan</button><button type="button" data-module="goals-projects">Build a reserve ↗</button>') +
      tabs + content + '</section>';
  }

  if (moduleId === "shopping") {
    const lists = state.shoppingLists ?? [];
    const listRows = lists.map(list => {
      const items = (list.items ?? []).map(item => '<div class="hub-shopping-item"><span><b>' + esc(item.name) + '</b><small>' + esc(item.quantity) + ' · ' + (item.purchased ? "Purchased" : "To buy") + '</small></span>' +
        (item.purchased ? '<span class="hub-status-done">Done</span>' : '<button type="button" data-quick="shopping" data-id="' + esc(list.id) + '|' + esc(item.id) + '">Record purchase</button>') + '</div>').join("");
      return '<section class="hub-shopping-list"><header><b>' + esc(list.name) + '</b><small>' + (list.items ?? []).length + ' items</small></header>' + (items || '<p>No items in this list.</p>') + '</section>';
    }).join("");
    const tabs = tabBar([["lists", "Lists"], ["tools", "Stock & tools"], ["records", "All records"]], activeTab, "Purchasing tools");
    let content = "";
    if (activeTab === "tools") {
      content = '<div class="hub-tool-grid"><section class="hub-content-panel">' + panelHeader("INVENTORY", "Stock movements", "Record stock purchases and consumption without creating a second financial expense.") +
        '<div class="hub-tool-actions"><button type="button" data-stock-purchase>＋ Record stock purchase</button><button type="button" data-stock-consumption>− Record stock consumption</button></div></section>' +
        '<section class="hub-content-panel">' + panelHeader("INVENTORY CONTROL", "Batches and expiry", "Receive batches and consume stock using the saved expiry and quantity records.") +
        '<div class="hub-tool-actions"><button type="button" data-receive-batch>＋ Receive inventory batch</button><button type="button" data-consume-batch>Record batch consumption</button></div></section></div>';
    } else {
      content = '<section class="hub-content-panel">' + panelHeader("SHOPPING LISTS", "Your lists", "Purchased items can be recorded as expenses in the ledger.", '<button type="button" data-add="shopping">＋ Add list</button>') +
        (listRows || emptyState("No shopping lists", "Create a list to organise planned purchases.", '<button type="button" data-add="shopping">Create a list ↗</button>')) + '</section>';
    }
    return '<section class="moneta-financial-hub hub-purchases">' +
      hero("purchases", "PURCHASES / EVERYDAY SPENDING", "Plan purchases before they become expenses.", "Keep shopping lists together and record a purchase only when it is actually made.", '<button type="button" data-add="shopping">＋ New list</button><button type="button" data-module="cashflow">Review spending ↗</button>') +
      tabs + content + '</section>';
  }

  if (moduleId === "administration") {
    const diagnostic = diagnoseState(state);
    const tabs = tabBar([["backup", "Backup"], ["integrity", "Data integrity"], ["records", "All records"]], activeTab, "Administration tools");
    const content = activeTab === "integrity"
      ? '<section class="hub-content-panel">' + panelHeader("LOCAL DIAGNOSTICS", "Data integrity", "Checks run locally. Invalid data is not silently rewritten.") + '<pre class="hub-diagnostic">' + esc(JSON.stringify(diagnostic, null, 2)) + '</pre></section>'
      : '<section class="hub-content-panel">' + panelHeader("YOUR DATA", "Backup and restore", "Create a JSON copy of your workspace or restore a previously exported backup.") +
        '<div class="hub-backup-actions"><button type="button" id="export">↓ Export backup</button><label class="hub-file-button">↑ Restore backup<input id="import-file" type="file" accept="application/json,.json"></label></div><p class="hub-privacy-note">Your financial records remain on this device. Keep a copy somewhere safe.</p></section>';
    return '<section class="moneta-financial-hub hub-administration">' +
      hero("administration", "MORE / DATA & CONTROL", "Your records. Your control.", "Backup, restore and inspect the integrity of your financial workspace.", '<button type="button" data-hub-tab="integrity">Run diagnostics ↗</button><button type="button" data-hub-tab="backup">Open backup tools</button>') +
      tabs + content + '</section>';
  }

  return "";
}
