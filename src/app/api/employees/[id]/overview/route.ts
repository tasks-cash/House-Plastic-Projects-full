import {
  isValidObjectId,
  requireAuth,
  resolveRouteId,
  type ApiContext,
} from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { canReadModule } from "@/lib/permissions";
import { mapTask, mapDailyReport, mapPayment, mapExpense } from "@/lib/mappers";
import Employee from "@/models/Employee";
import Task from "@/models/Task";
import DailyReport from "@/models/DailyReport";
import Expense from "@/models/Expense";
import Payment from "@/models/Payment";
import User from "@/models/User";

/**
 * Aggregated operational profile for one employee. Financial sections are
 * included ONLY for roles with explicit financial permissions — being
 * referenced by an expense never grants visibility into money records.
 */
export const GET = requireAuth(async (_request, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Employee not found", { status: 404 });
  }

  const employee = await Employee.findById(id).lean();
  if (!employee) return jsonError("Employee not found", { status: 404 });

  const employeeId = id;
  const canSeeMoney = canReadModule(session.role, "expenses");

  const [tasks, reports] = await Promise.all([
    Task.find({
      $or: [{ assignedToId: employeeId }, { assignedToIds: employeeId }],
    })
      .sort({ dueTime: -1 })
      .limit(100)
      .lean(),
    DailyReport.find({ employeeId }).sort({ date: -1 }).limit(100).lean(),
  ]);

  const result: Record<string, unknown> = {
    employee: {
      id: String(employee._id),
      name: employee.name,
      jobTitle: employee.jobTitle ?? "",
      role: employee.role,
      status: employee.status,
      phone: employee.phone ?? "",
      email: employee.email ?? "",
      assignedGreenhouse: employee.assignedGreenhouse ?? "",
      salaryType: employee.salaryType,
      salaryAmount: employee.salaryAmount ?? 0,
      startDate: employee.startDate ? employee.startDate.toISOString() : "",
      responsibilities: employee.responsibilities ?? "",
      notes: employee.notes ?? "",
      hasUserAccount: Boolean(employee.userId),
      userId: employee.userId ? String(employee.userId) : "",
    },
    tasks: tasks.map(mapTask),
    reports: reports.map(mapDailyReport),
    counts: {
      tasks: tasks.length,
      reports: reports.length,
    },
    canSeeMoney,
  };

  if (canSeeMoney) {
    const expenses = await Expense.find({
      $or: [
        { employeeId },
        { responsibleEmployeeId: employeeId },
        { approvedById: employeeId },
      ],
    })
      .sort({ date: -1 })
      .limit(100)
      .lean();

    const salaryPayments = await Payment.find({
      kind: "salary",
      targetModel: "Employee",
      target: employeeId,
    })
      .sort({ date: -1 })
      .limit(100)
      .lean();

    result.expenses = expenses.map(mapExpense);
    result.salaryPayments = salaryPayments.map(mapPayment);
    (result.counts as Record<string, number>).expenses = expenses.length;
    (result.counts as Record<string, number>).salaryPayments = salaryPayments.length;
  }

  // Account status helps managers run the account-activation workflow.
  if (employee.userId && canReadModule(session.role, "employees")) {
    const user = await User.findById(employee.userId).select("name role isActive").lean();
    result.userAccount = user
      ? { id: String(user._id), name: user.name, role: user.role, isActive: user.isActive }
      : null;
  }

  return jsonSuccess(result);
});