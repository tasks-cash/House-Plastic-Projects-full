import type { NextRequest } from "next/server";
import { requireModuleRead } from "@/lib/api-handler";
import { jsonError } from "@/lib/api-response";
import { toCsv } from "@/lib/csv";
import Sale from "@/models/Sale";
import Expense from "@/models/Expense";
import Debt from "@/models/Debt";
import Employee from "@/models/Employee";
import Task from "@/models/Task";
import DailyReport from "@/models/DailyReport";
import Payment from "@/models/Payment";

export const dynamic = "force-dynamic";

function dateFilter(from?: string | null, to?: string | null) {
  const filter: Record<string, unknown> = {};
  if (from || to) {
    const range: Record<string, Date> = {};
    if (from) range["$gte"] = new Date(from);
    if (to) range["$lte"] = new Date(to);
    filter.date = range;
  }
  return filter;
}

function csvResponse(filename: string, csv: string) {
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

/**
 * CSV export of business records, respecting date filters and permissions.
 * Entities: sales, expenses, debts, payments, employees, tasks, daily-reports.
 */
export const GET = requireModuleRead("reports", async (request: NextRequest) => {
  const { searchParams } = request.nextUrl;
  const entity = searchParams.get("entity") ?? "sales";
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const stamp = new Date().toISOString().slice(0, 10);

  if (entity === "sales") {
    const rows = await Sale.find({ ...dateFilter(from, to), status: { $ne: "cancelled" } })
      .sort({ date: -1 })
      .lean();
    return csvResponse(
      `agropulse-sales-${stamp}.csv`,
      toCsv(
        ["date", "client", "greenhouse", "product", "weight", "unit", "price", "discount", "total", "paid", "remaining", "status", "notes"],
        rows.map((s) => [
          new Date(s.date).toISOString().slice(0, 10),
          s.client ?? "",
          s.greenhouse ?? "",
          s.product,
          s.weight,
          s.unit,
          s.pricePerUnit,
          s.discount ?? 0,
          s.total,
          s.paid,
          s.remaining,
          s.status,
          s.notes ?? "",
        ])
      )
    );
  }

  if (entity === "expenses") {
    const rows = await Expense.find({ ...dateFilter(from, to), status: { $ne: "cancelled" } })
      .sort({ date: -1 })
      .lean();
    return csvResponse(
      `agropulse-expenses-${stamp}.csv`,
      toCsv(
        ["date", "category", "title", "supplier", "amount", "paid", "remaining", "payment", "status", "greenhouse", "notes"],
        rows.map((e) => [
          new Date(e.date).toISOString().slice(0, 10),
          e.category,
          e.title,
          e.supplier ?? "",
          e.amount,
          e.paid ?? 0,
          e.remaining ?? 0,
          e.payment,
          e.status ?? "",
          e.greenhouse ?? "",
          e.notes ?? "",
        ])
      )
    );
  }

  if (entity === "debts") {
    const rows = await Debt.find({ ...dateFilter(from, to), status: { $ne: "cancelled" } })
      .sort({ date: -1 })
      .lean();
    return csvResponse(
      `agropulse-debts-${stamp}.csv`,
      toCsv(
        ["date", "person", "contact", "direction", "category", "source", "amount", "paid", "remaining", "dueDate", "status", "notes"],
        rows.map((d) => [
          new Date(d.date).toISOString().slice(0, 10),
          d.person,
          d.contact ?? "",
          d.direction,
          d.category,
          d.source,
          d.amount,
          d.paid,
          d.remaining,
          d.dueDate ? new Date(d.dueDate).toISOString().slice(0, 10) : "",
          d.status,
          d.notes ?? "",
        ])
      )
    );
  }

  if (entity === "payments") {
    const rows = await Payment.find(dateFilter(from, to)).sort({ date: -1 }).lean();
    return csvResponse(
      `agropulse-payments-${stamp}.csv`,
      toCsv(
        ["date", "kind", "targetModel", "targetId", "amount", "method", "notes", "recordedBy"],
        rows.map((p) => [
          new Date(p.date).toISOString().slice(0, 10),
          p.kind,
          p.targetModel,
          String(p.target),
          p.amount,
          p.method,
          p.notes ?? "",
          p.createdByName ?? "",
        ])
      )
    );
  }

  if (entity === "employees") {
    const rows = await Employee.find().sort({ name: 1 }).lean();
    return csvResponse(
      `agropulse-employees-${stamp}.csv`,
      toCsv(
        ["name", "jobTitle", "role", "status", "employmentType", "startDate", "salaryType", "salaryAmount", "phone", "email", "assignedGreenhouse", "notes"],
        rows.map((e) => [
          e.name,
          e.jobTitle ?? "",
          e.role,
          e.status,
          e.employmentType ?? "",
          e.startDate ? new Date(e.startDate).toISOString().slice(0, 10) : "",
          e.salaryType ?? "",
          e.salaryAmount ?? 0,
          e.phone ?? "",
          e.email ?? "",
          e.assignedGreenhouse ?? "",
          e.notes ?? "",
        ])
      )
    );
  }

  if (entity === "tasks") {
    const rows = await Task.find(dateFilter(from, to)).sort({ dueTime: 1 }).lean();
    return csvResponse(
      `agropulse-tasks-${stamp}.csv`,
      toCsv(
        ["dueTime", "title", "category", "assignedTo", "greenhouse", "priority", "status", "description"],
        rows.map((t) => [
          new Date(t.dueTime).toISOString(),
          t.title,
          t.category ?? "",
          t.assignedTo,
          t.greenhouse,
          t.priority,
          t.status,
          t.description ?? "",
        ])
      )
    );
  }

  if (entity === "daily-reports") {
    const rows = await DailyReport.find(dateFilter(from, to)).sort({ date: -1 }).lean();
    return csvResponse(
      `agropulse-daily-reports-${stamp}.csv`,
      toCsv(
        ["workDate", "title", "employee", "greenhouse", "status", "workDone", "problems", "productionNotes", "submittedAt", "reviewedAt"],
        rows.map((r) => [
          new Date(r.date).toISOString().slice(0, 10),
          r.title ?? "",
          r.employee,
          r.greenhouse ?? "",
          r.status,
          r.workDone ?? "",
          r.problems ?? "",
          r.productionNotes ?? "",
          r.submittedAt ? new Date(r.submittedAt).toISOString() : "",
          r.reviewedAt ? new Date(r.reviewedAt).toISOString() : "",
        ])
      )
    );
  }

  return jsonError(`Unknown export entity "${entity}"`, { status: 400 });
});
