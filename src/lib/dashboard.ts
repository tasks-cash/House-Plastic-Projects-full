import {
  mapDailyReport,
  mapDebt,
  mapExpense,
  mapSale,
  mapTask,
} from "@/lib/mappers";
import { roundMoney } from "@/lib/money";
import Sale from "@/models/Sale";
import Expense from "@/models/Expense";
import Debt from "@/models/Debt";
import Task from "@/models/Task";
import DailyReport from "@/models/DailyReport";
import Employee from "@/models/Employee";
import Payment from "@/models/Payment";

export type DashboardPeriod =
  | "today"
  | "yesterday"
  | "this_week"
  | "this_month"
  | "this_year"
  | "last_year"
  | "all"
  | "custom";

export function resolveRange(
  period: DashboardPeriod,
  from?: string | null,
  to?: string | null
) {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let start: Date | null = null;
  let end: Date | null = null;

  switch (period) {
    case "today":
      start = startOfDay;
      end = now;
      break;
    case "yesterday": {
      start = new Date(startOfDay);
      start.setDate(start.getDate() - 1);
      end = startOfDay;
      break;
    }
    case "this_week": {
      start = new Date(startOfDay);
      start.setDate(start.getDate() - start.getDay());
      end = now;
      break;
    }
    case "this_month":
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = now;
      break;
    case "this_year":
      start = new Date(now.getFullYear(), 0, 1);
      end = now;
      break;
    case "last_year":
      start = new Date(now.getFullYear() - 1, 0, 1);
      end = new Date(now.getFullYear(), 0, 1);
      break;
    case "custom":
      start = from ? new Date(from) : null;
      end = to ? new Date(to) : null;
      if (start && Number.isNaN(start.getTime())) start = null;
      if (end && Number.isNaN(end.getTime())) end = null;
      break;
    case "all":
    default:
      start = null;
      end = null;
      break;
  }
  return { start, end };
}

function dateMatch(start: Date | null, end: Date | null) {
  const match: Record<string, unknown> = {};
  if (start || end) {
    const range: Record<string, Date> = {};
    if (start) range["$gte"] = start;
    if (end) range["$lte"] = end;
    match.date = range;
  }
  return match;
}

/** Sum a money field in integer centimes to avoid float drift. */
function sumCents(field: string) {
  return {
    $sum: {
      $toInt: { $round: [{ $multiply: [`$${field}`, 100] }, 0] },
    },
  };
}

const FINANCIAL_ROLES = new Set(["owner", "admin", "manager", "accountant"]);

export interface DashboardSummaryParams {
  period: DashboardPeriod;
  from?: string | null;
  to?: string | null;
  seasonId?: string | null;
  greenhouse?: string | null;
  role: string;
}

export async function buildDashboardSummary(params: DashboardSummaryParams) {
  const { start, end } = resolveRange(params.period, params.from, params.to);

  const scopeMatch: Record<string, unknown> = {};
  if (params.seasonId) scopeMatch.seasonId = params.seasonId;
  if (params.greenhouse) scopeMatch.greenhouse = params.greenhouse;

  const inRange = {
    ...scopeMatch,
    ...dateMatch(start, end),
    status: { $ne: "cancelled" },
  };
  const financialsVisible = FINANCIAL_ROLES.has(params.role);

  // ---- Operational statistics (all roles) ----
  const [employeeCounts, taskCounts, reportCounts, overdueTasksCount] =
    await Promise.all([
      Employee.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Task.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      DailyReport.aggregate([
        { $match: scopeMatch },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Task.countDocuments({
        dueTime: { $lt: new Date() },
        status: { $in: ["pending", "in_progress"] },
      }),
    ]);

  const countBy = (rows: unknown[]) =>
    Object.fromEntries(
      (rows as { _id: string | null; count: number }[]).map((r) => [
        r._id ?? "unknown",
        r.count,
      ])
    );

  const employeesBy = countBy(employeeCounts);
  const tasksBy = countBy(taskCounts);
  const reportsBy = countBy(reportCounts);

  const [pendingTasks, missingReports] = await Promise.all([
    Task.find({ status: { $in: ["pending", "in_progress", "late"] } })
      .sort({ dueTime: 1 })
      .limit(10)
      .lean(),
    DailyReport.find({ status: "missing" }).sort({ date: -1 }).limit(10).lean(),
  ]);

  const base = {
    period: params.period,
    range: {
      from: start ? start.toISOString() : null,
      to: end ? end.toISOString() : null,
    },
    financialsVisible,
    employees: {
      total: Object.values(employeesBy).reduce((a, b) => a + b, 0),
      active: employeesBy.active ?? 0,
      inactive: employeesBy.inactive ?? 0,
    },
    tasks: {
      pending: tasksBy.pending ?? 0,
      inProgress: tasksBy.in_progress ?? 0,
      completed: tasksBy.done ?? 0,
      overdue: overdueTasksCount,
      cancelled: tasksBy.cancelled ?? 0,
    },
    reports: {
      draft: reportsBy.draft ?? 0,
      submitted: reportsBy.submitted ?? 0,
      needsReview: reportsBy.needs_review ?? 0,
      changesRequested: reportsBy.changes_requested ?? 0,
      approved: reportsBy.approved ?? 0,
      missing: reportsBy.missing ?? 0,
    },
    pendingTasks: pendingTasks.map((t) => mapTask(t)),
    missingReports: missingReports.map((r) => mapDailyReport(r)),
  };

  if (!financialsVisible) {
    return {
      ...base,
      totalSales: 0,
      totalPaidSales: 0,
      remainingCustomerDebts: 0,
      totalExpenses: 0,
      debtsWeOwe: 0,
      debtsOwedToUs: 0,
      netProfit: 0,
      totalWeight: 0,
      todayRevenue: 0,
      todayExpenses: 0,
      operatingExpenses: 0,
      capitalPurchases: 0,
      inventoryPurchases: 0,
      recognizedLosses: 0,
      otherBusinessCosts: 0,
      expensesByType: {
        operational: 0,
        capital: 0,
        inventory: 0,
        other: 0,
        loss: 0,
      },
      recentSales: [],
      recentExpenses: [],
      recentDebts: [],
    };
  }

  // ---- Financial aggregations (computed in centimes server-side) ----
  const [
    salesAgg,
    expensesAgg,
    expenseTypeAgg,
    salePaymentsAgg,
    outPaymentsAgg,
    receivableAgg,
    payableAgg,
  ] = await Promise.all([
    Sale.aggregate([
      { $match: inRange },
      {
        $group: {
          _id: null,
          totalCents: sumCents("total"),
          paidCents: sumCents("paid"),
          remainingCents: sumCents("remaining"),
          weight: { $sum: "$weight" },
        },
      },
    ]),
    Expense.aggregate([
      { $match: inRange },
      {
        $group: {
          _id: null,
          amountCents: sumCents("amount"),
          paidCents: sumCents("paid"),
          remainingCents: sumCents("remaining"),
        },
      },
    ]),
    // Breakdown by financial classification — capital purchases, inventory
    // acquisitions and recognized losses are never lumped into "expenses".
    Expense.aggregate([
      { $match: inRange },
      {
        $group: {
          _id: { $ifNull: ["$expenseType", "operational"] },
          amountCents: sumCents("amount"),
        },
      },
    ]),
    Payment.aggregate([
      { $match: { kind: "sale", ...dateMatch(start, end) } },
      { $group: { _id: null, cents: sumCents("amount") } },
    ]),
    Payment.aggregate([
      {
        $match: {
          kind: { $in: ["expense", "debt", "salary"] },
          ...dateMatch(start, end),
        },
      },
      { $group: { _id: "$kind", cents: sumCents("amount") } },
    ]),
    // Current outstanding receivables (all-time): unpaid sale balances.
    Sale.aggregate([
      { $match: { ...scopeMatch, status: { $in: ["unpaid", "partial"] } } },
      { $group: { _id: null, cents: sumCents("remaining") } },
    ]),
    // Current outstanding payables (all-time): debts we owe.
    Debt.aggregate([
      {
        $match: {
          ...scopeMatch,
          direction: "we_owe",
          status: { $in: ["active", "partial", "overdue"] },
        },
      },
      { $group: { _id: null, cents: sumCents("remaining") } },
    ]),
  ]);

  type CentRow = { cents?: number };
  type SalesRow = {
    totalCents?: number;
    paidCents?: number;
    remainingCents?: number;
    weight?: number;
  };
  type ExpenseRow = {
    amountCents?: number;
    paidCents?: number;
    remainingCents?: number;
  };

  const centsOf = (rows: CentRow[]) => roundMoney((rows[0]?.cents ?? 0) / 100);
  const salesRow = (salesAgg as SalesRow[])[0];
  const expenseRow = (expensesAgg as ExpenseRow[])[0];

  const totalSales = roundMoney((salesRow?.totalCents ?? 0) / 100);
  const totalExpenses = roundMoney((expenseRow?.amountCents ?? 0) / 100);

  const expenseTypeCents = Object.fromEntries(
    (expenseTypeAgg as { _id: string; cents: number }[]).map((r) => [
      r._id,
      r.cents,
    ])
  );
  const typeAmount = (type: string) =>
    roundMoney((expenseTypeCents[type] ?? 0) / 100);
  // Operational costs only — capital/inventory/loss are reported separately so
  // cash flow and operating results are never double counted.
  const operatingExpenses = typeAmount("operational");
  const capitalPurchases = typeAmount("capital");
  const inventoryPurchases = typeAmount("inventory");
  const recognizedLosses = typeAmount("loss");
  const otherBusinessCosts = typeAmount("other");

  const cashReceived = centsOf(salePaymentsAgg as CentRow[]);
  const outByKind = Object.fromEntries(
    (outPaymentsAgg as { _id: string; cents: number }[]).map((r) => [
      r._id,
      r.cents,
    ])
  );
  const cashPaid = roundMoney(
    ((outByKind.expense ?? 0) +
      (outByKind.debt ?? 0) +
      (outByKind.salary ?? 0)) /
      100
  );

  const outstandingReceivables = centsOf(receivableAgg as CentRow[]);
  const outstandingPayables = centsOf(payableAgg as CentRow[]);

  // ---- Monthly series (accurate: records grouped by business date) ----
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
  twelveMonthsAgo.setDate(1);
  twelveMonthsAgo.setHours(0, 0, 0, 0);

  const monthKey = { $dateToString: { format: "%Y-%m", date: "$date" } };
  const [
    salesByMonth,
    expensesByMonth,
    cashInByMonth,
    cashOutByMonth,
    debtsByMonth,
    debtPaymentsByMonth,
  ] = await Promise.all([
    Sale.aggregate([
      {
        $match: {
          ...scopeMatch,
          status: { $ne: "cancelled" },
          date: { $gte: twelveMonthsAgo },
        },
      },
      { $group: { _id: monthKey, cents: sumCents("total") } },
    ]),
    Expense.aggregate([
      {
        $match: {
          ...scopeMatch,
          status: { $ne: "cancelled" },
          date: { $gte: twelveMonthsAgo },
        },
      },
      { $group: { _id: monthKey, cents: sumCents("amount") } },
    ]),
    Payment.aggregate([
      { $match: { kind: "sale", date: { $gte: twelveMonthsAgo } } },
      { $group: { _id: monthKey, cents: sumCents("amount") } },
    ]),
    Payment.aggregate([
      {
        $match: {
          kind: { $in: ["expense", "debt", "salary"] },
          date: { $gte: twelveMonthsAgo },
        },
      },
      { $group: { _id: monthKey, cents: sumCents("amount") } },
    ]),
    Debt.aggregate([
      {
        $match: {
          ...scopeMatch,
          status: { $ne: "cancelled" },
          date: { $gte: twelveMonthsAgo },
        },
      },
      { $group: { _id: monthKey, cents: sumCents("amount") } },
    ]),
    Payment.aggregate([
      { $match: { kind: "debt", date: { $gte: twelveMonthsAgo } } },
      { $group: { _id: monthKey, cents: sumCents("amount") } },
    ]),
  ]);

  const toMap = (rows: unknown[]) =>
    Object.fromEntries(
      (rows as { _id: string; cents: number }[]).map((r) => [
        r._id,
        roundMoney(r.cents / 100),
      ])
    );

  const salesMap = toMap(salesByMonth);
  const expensesMap = toMap(expensesByMonth);
  const cashInMap = toMap(cashInByMonth);
  const cashOutMap = toMap(cashOutByMonth);
  const debtsMap = toMap(debtsByMonth);
  const debtPaymentsMap = toMap(debtPaymentsByMonth);

  const series: {
    month: string;
    sales: number;
    expenses: number;
    cashReceived: number;
    cashPaid: number;
    newDebts: number;
    debtPayments: number;
  }[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(
      twelveMonthsAgo.getFullYear(),
      twelveMonthsAgo.getMonth() + i,
      1
    );
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    series.push({
      month: key,
      sales: salesMap[key] ?? 0,
      expenses: expensesMap[key] ?? 0,
      cashReceived: cashInMap[key] ?? 0,
      cashPaid: cashOutMap[key] ?? 0,
      newDebts: debtsMap[key] ?? 0,
      debtPayments: debtPaymentsMap[key] ?? 0,
    });
  }

  // ---- Recent lists (bounded fetches; totals come from aggregation) ----
  const [recentSales, recentExpenses, recentDebts] = await Promise.all([
    Sale.find({ ...scopeMatch, status: { $ne: "cancelled" } })
      .sort({ date: -1 })
      .limit(5)
      .lean(),
    Expense.find({ ...scopeMatch, status: { $ne: "cancelled" } })
      .sort({ date: -1 })
      .limit(5)
      .lean(),
    Debt.find({ ...scopeMatch, status: { $ne: "cancelled" } })
      .sort({ date: -1 })
      .limit(5)
      .lean(),
  ]);

  return {
    ...base,
    // Legacy keys (kept for the existing UI) — period-scoped.
    totalSales,
    totalPaidSales: roundMoney((salesRow?.paidCents ?? 0) / 100),
    remainingCustomerDebts: roundMoney((salesRow?.remainingCents ?? 0) / 100),
    totalExpenses,
    debtsWeOwe: outstandingPayables,
    debtsOwedToUs: outstandingReceivables,
    // Operating result on an accrual basis (sales − expenses for the period).
    netProfit: roundMoney(totalSales - totalExpenses),
    totalWeight: roundMoney(salesRow?.weight ?? 0),
    todayRevenue: cashReceived,
    todayExpenses: cashPaid,
    // Clearly-labelled financial indicators.
    salesTotal: totalSales,
    salesPaid: roundMoney((salesRow?.paidCents ?? 0) / 100),
    salesOutstanding: roundMoney((salesRow?.remainingCents ?? 0) / 100),
    expensesIncurred: totalExpenses,
    expensesPaid: roundMoney((expenseRow?.paidCents ?? 0) / 100),
    expensesOutstanding: roundMoney((expenseRow?.remainingCents ?? 0) / 100),
    // Financial classification breakdown (see EXPENSE_TYPES).
    operatingExpenses,
    capitalPurchases,
    inventoryPurchases,
    recognizedLosses,
    otherBusinessCosts,
    expensesByType: {
      operational: operatingExpenses,
      capital: capitalPurchases,
      inventory: inventoryPurchases,
      other: otherBusinessCosts,
      loss: recognizedLosses,
    },
    cashReceived,
    cashPaid,
    cashPaidBreakdown: {
      expenses: roundMoney((outByKind.expense ?? 0) / 100),
      debtPayments: roundMoney((outByKind.debt ?? 0) / 100),
      salaries: roundMoney((outByKind.salary ?? 0) / 100),
    },
    operatingResult: roundMoney(totalSales - totalExpenses),
    outstandingReceivables,
    outstandingPayables,
    series,
    taskStatusSummary: {
      pending: tasksBy.pending ?? 0,
      inProgress: tasksBy.in_progress ?? 0,
      completed: tasksBy.done ?? 0,
      overdue: overdueTasksCount,
      cancelled: tasksBy.cancelled ?? 0,
    },
    recentSales: recentSales.map((s) => mapSale(s)),
    recentExpenses: recentExpenses.map((e) => mapExpense(e)),
    recentDebts: recentDebts.map((d) => mapDebt(d)),
  };
}
