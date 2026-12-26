export const MODULES = [
  { id:"payment-plans", title:"Payment plans", subtitle:"Instalments and recurring commitments", description:"Track what you are paying, how many instalments remain, and when the next one is due.", group:"commitments", icon:"◫", kind:"register", collection:"paymentPlans", fields:[
    ["name","Plan or purchase","text",true],["provider","Provider","text",false],["installmentAmount","Amount per instalment","money",true],["installments","Total instalments","number",true],["paidInstallments","Already paid","number",true],["frequency","Payment frequency","select",true,[["weekly","Weekly"],["monthly","Monthly"],["quarterly","Quarterly"],["yearly","Yearly"]]],["startDate","First payment date","date",true],["nextDate","Next due date","date",false]
  ]},
  { id:"clients", title:"Clients & services", subtitle:"A simple client book and service diary", description:"Save client rates, expected visits, and the amounts you actually receive. Add several amounts to one service and let MONETA total them.", group:"income", icon:"◉", kind:"clients", collection:"clients", fields:[
    ["name","Client name","text",true],["service","Usual service","text",false],["defaultAmount","Usual amount","money",false],["frequency","Usual cadence","select",false,[["on-demand","As needed"],["weekly","Weekly"],["fortnightly","Fortnightly"],["monthly","Monthly"]]],["nextDate","Next expected visit","date",false]
  ]},
  { id:"income-sources", title:"Income sources", subtitle:"Salary, freelance work and regular income", description:"Keep recurring income expectations in one place, without treating them as money already received.", group:"income", icon:"↗", kind:"register", collection:"incomeSources", fields:[
    ["name","Income source","text",true],["amount","Expected amount","money",true],["frequency","Frequency","select",true,[["weekly","Weekly"],["fortnightly","Fortnightly"],["monthly","Monthly"],["yearly","Yearly"]]],["nextDate","Next expected date","date",true],["accountId","Account to receive it","account",false]
  ]},
  { id:"income", title:"Income records", subtitle:"Money actually received", description:"Record confirmed income in seconds. Only saved receipts affect your tracked balance.", group:"income", icon:"+", kind:"register", collection:"incomeItems", fields:[
    ["name","What was received?","text",true],["amount","Amount received","money",true],["date","Date received","date",true],["source","Source or client","text",false],["accountId","Received into","account",false],["memberId","Received by","member",false]
  ]},
  { id:"expenses", title:"Spending log", subtitle:"Record what has actually gone out", description:"Capture everyday spending, choose a category, and keep your manual balance accurate.", group:"money", icon:"↘", kind:"register", collection:"expenses", fields:[
    ["name","What did you pay for?","text",true],["amount","Amount paid","money",true],["date","Payment date","date",true],["category","Category","select",true,[["home","Home"],["food","Food"],["transport","Transport"],["health","Health"],["education","Education"],["leisure","Leisure"],["work","Work"],["other","Other"]]],["accountId","Paid from","account",false],["memberId","Paid by","member",false],["allocation","Expense allocation","select",true,[["individual","Individual expense"],["shared","Shared equally across household"]]]
  ]},
  { id:"budgets", title:"Budgets", subtitle:"Set limits that make sense", description:"Compare your monthly spending with the limit you chose for each category.", group:"money", icon:"▥", kind:"budgets", collection:"budgets", fields:[
    ["category","Budget category","select",true,[["home","Home"],["food","Food"],["transport","Transport"],["health","Health"],["education","Education"],["leisure","Leisure"],["work","Work"],["other","Other"]]],["limitAmount","Monthly limit","money",true],["period","Period","select",true,[["monthly","Monthly"],["weekly","Weekly"]]],["notes","Notes","text",false]
  ]},
  { id:"bills", title:"Bills & due dates", subtitle:"Know what is coming up", description:"List bills before they are paid. Marking a bill as paid creates one confirmed expense.", group:"commitments", icon:"▤", kind:"bills", collection:"bills", fields:[
    ["name","Bill name","text",true],["amount","Amount due","money",true],["dueDate","Due date","date",true],["category","Category","select",false,[["home","Home"],["utilities","Utilities"],["transport","Transport"],["health","Health"],["other","Other"]]],["accountId","Pay from","account",false],["memberId","Responsible member","member",false]
  ]},
  { id:"subscriptions", title:"Subscriptions", subtitle:"Monthly and annual renewals", description:"Keep memberships, software, services and renewals visible, including their next renewal date.", group:"commitments", icon:"⟳", kind:"subscriptions", collection:"subscriptions", fields:[
    ["name","Subscription","text",true],["amount","Renewal amount","money",true],["frequency","Renewal cycle","select",true,[["monthly","Monthly"],["yearly","Yearly"]]],["renewalDate","Next renewal","date",true],["accountId","Pay from","account",false],["memberId","Responsible member","member",false]
  ]},
  { id:"calendar", title:"Financial calendar", subtitle:"A timeline of dates that matter", description:"See planned payments, bills, client visits and expected income together.", group:"commitments", icon:"▦", kind:"calendar" },
  { id:"goals", title:"Goals", subtitle:"Make progress visible", description:"Set a target, track contributions, and see how much remains.", group:"goals", icon:"◎", kind:"goals", collection:"goals", fields:[
    ["name","Goal name","text",true],["targetAmount","Target amount","money",true],["currentAmount","Already saved","money",false],["dueDate","Target date","date",false]
  ]},
  { id:"reserves", title:"Reserves", subtitle:"Money set aside for a purpose", description:"Separate emergency savings and earmarked funds from your everyday balance.", group:"goals", icon:"◌", kind:"reserves", collection:"reserves", fields:[
    ["name","Reserve name","text",true],["targetAmount","Target amount","money",true],["currentAmount","Current amount","money",false],["category","Purpose","select",false,[["emergency","Emergency"],["annual","Annual costs"],["health","Health"],["home","Home"],["other","Other"]]]
  ]},
  { id:"debts", title:"Debt tracker", subtitle:"A clearer route to repayment", description:"Track outstanding balances and minimum payments without connecting to a lender.", group:"goals", icon:"⇣", kind:"debts", collection:"debts", fields:[
    ["name","Debt or creditor","text",true],["balance","Outstanding balance","money",true],["minimumPayment","Usual payment","money",false],["dueDate","Next due date","date",false],["interestRate","Interest rate (%)","number",false]
  ]},
  { id:"purchases", title:"Purchase plans", subtitle:"Prepare before you spend", description:"Plan a larger purchase, set aside money, and track the amount still needed.", group:"goals", icon:"◇", kind:"purchases", collection:"purchasePlans", fields:[
    ["name","What are you planning to buy?","text",true],["targetAmount","Expected price","money",true],["savedAmount","Already set aside","money",false],["dueDate","Target date","date",false],["priority","Priority","select",false,[["high","High"],["medium","Medium"],["low","Low"]]]
  ]},
  { id:"instalment-simulator", title:"Instalment simulator", subtitle:"Test a payment before committing", description:"Compare instalment sizes, total cost and the effect on your monthly room.", group:"tools", icon:"⊞", kind:"simulator" },
  { id:"accounts", title:"Manual accounts", subtitle:"Cash, current accounts and wallets", description:"Enter opening balances yourself. MONETA never reads or connects to a bank account.", group:"money", icon:"▣", kind:"accounts", collection:"accounts", fields:[
    ["name","Account name","text",true],["institution","Bank or institution","text",false],["type","Account type","select",true,[["current","Current account"],["savings","Savings"],["cash","Cash"],["wallet","Digital wallet"],["other","Other"]]],["openingBalance","Opening balance","money",true]
  ]},
  { id:"assets", title:"Assets", subtitle:"Things you own and their estimated value", description:"Keep a manually updated view of valuable belongings and property.", group:"goals", icon:"⬡", kind:"assets", collection:"assets", fields:[
    ["name","Asset name","text",true],["value","Estimated value","money",true],["category","Asset type","select",true,[["property","Property"],["vehicle","Vehicle"],["equipment","Equipment"],["investment","Investment"],["other","Other"]]],["updatedAt","Valuation date","date",true]
  ]},
  { id:"net-worth", title:"Net worth", subtitle:"A broader picture of what you own and owe", description:"Combines tracked account balances and assets, less the debts you have recorded.", group:"insights", icon:"◈", kind:"networth" },
  { id:"forecast", title:"Cash-flow forecast", subtitle:"Expected money in and money out", description:"A projection based on your own schedules, recurring income, client visits and planned payments.", group:"insights", icon:"⌁", kind:"forecast" },
  { id:"work-calculator", title:"Service calculator", subtitle:"Price a job without mental arithmetic", description:"Add service items, quantities and costs. See the total, costs and estimated margin before saving a quote.", group:"tools", icon:"∑", kind:"calculator" },
  { id:"transfers", title:"Transfers", subtitle:"Move money between your own records", description:"Record a movement between manual accounts. It changes the account balances but never counts as income or spending.", group:"money", icon:"⇄", kind:"transfers", collection:"transfers" },
  { id:"household", title:"Household", subtitle:"People, shared costs and responsibilities", description:"Track up to seven household members in this profile, see who paid, allocate shared expenses and assign bills.", group:"household", icon:"⌂", kind:"household" },
  { id:"groceries", title:"Groceries & prices", subtitle:"Shopping lists, product prices and your own basket", description:"Build shopping lists, record stores and labels, compare unit prices and use your own purchase history to improve forecasts.", group:"household", icon:"▣", kind:"groceries" },
  { id:"currency-intelligence", title:"Currency intelligence", subtitle:"Exchange consensus and purchasing-power context", description:"Compare multiple exchange-rate sources, inspect publication freshness and understand market conversion separately from household price levels.", group:"global", icon:"◎", kind:"currency-intelligence" },
  { id:"monthly-review", title:"Monthly review", subtitle:"Understand the month you just lived", description:"Review confirmed income, spending, budget use and the difference between actuals and expectations.", group:"insights", icon:"▧", kind:"review" }
];

export const GROUPS = [
  { id:"income", title:"Income & work", description:"Clients, services and money coming in", modules:["clients","income-sources","income","work-calculator"] },
  { id:"money", title:"Everyday money", description:"Manual accounts, transfers and spending", modules:["accounts","transfers","expenses","budgets","assets"] },
  { id:"commitments", title:"Plans & commitments", description:"Payments, renewals and dates", modules:["payment-plans","bills","subscriptions","calendar"] },
  { id:"goals", title:"Goals & protection", description:"Savings, debt and planned purchases", modules:["goals","reserves","debts","purchases"] },
  { id:"insights", title:"Forecasts & insight", description:"Your financial outlook and monthly review", modules:["forecast","net-worth","monthly-review","instalment-simulator"] },
  { id:"household", title:"Household & shopping", description:"People, groceries and the prices you record", modules:["household","groceries"] },
  { id:"global", title:"Global finance", description:"Exchange rates and purchasing-power context", modules:["currency-intelligence"] }
];

export const CURRENCY = "BRL";
export const getModule = id => MODULES.find(item => item.id === id);
