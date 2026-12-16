import type { NextRequest } from "next/server";
import {
  isValidObjectId,
  parseJsonBody,
  requireAuth,
  requireDelete,
  requireModuleWrite,
  resolveRouteId,
  type ApiContext,
} from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { notifyUsers } from "@/lib/chat";
import { mapDailyReport } from "@/lib/mappers";
import { formatZodError, dailyReportUpdateSchema } from "@/lib/validations";
import DailyReport from "@/models/DailyReport";
import Employee from "@/models/Employee";

export const GET = requireAuth(async (_request: NextRequest, context: ApiContext) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Report not found", { status: 404 });
  }

  const report = await DailyReport.findById(id).lean();
  if (!report) {
    return jsonError("Report not found", { status: 404 });
  }

  return jsonSuccess(mapDailyReport(report));
});

export const PUT = requireModuleWrite("daily-reports", async (request: NextRequest, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Report not found", { status: 404 });
  }

  const report = await DailyReport.findById(id);
  if (!report) {
    return jsonError("Report not found", { status: 404 });
  }

  const body = await parseJsonBody(request);
  const parsed = dailyReportUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  const data = parsed.data;
  const previousStatus = report.status;

  if (data.date) report.date = new Date(data.date);
  if (data.employee !== undefined) report.employee = data.employee;
  if (data.greenhouse !== undefined) report.greenhouse = data.greenhouse;
  if (data.workDone !== undefined) report.workDone = data.workDone;
  if (data.problems !== undefined) report.problems = data.problems;
  if (data.productionNotes !== undefined) report.productionNotes = data.productionNotes;
  if (data.notes !== undefined) report.notes = data.notes;
  if (data.photosCount !== undefined) report.photosCount = data.photosCount;
  if (data.supervisorComments !== undefined) {
    report.supervisorComments = data.supervisorComments;
  }
  if (data.status !== undefined) {
    report.status = data.status;
    // Review metadata is recorded only for actual review transitions.
    const reviewStatuses = ["approved", "changes_requested", "needs_review"];
    if (reviewStatuses.includes(data.status) && data.status !== previousStatus) {
      report.reviewedById = session.userId as never;
      report.reviewedAt = new Date();
    }
    if (data.status === "submitted" && previousStatus === "draft") {
      report.submittedById = session.userId as never;
      report.submittedAt = new Date();
    }
  }

  await report.save();

  // Notify the report author about review outcomes (never financial data).
  if (
    data.status !== undefined &&
    data.status !== previousStatus &&
    ["approved", "changes_requested"].includes(data.status)
  ) {
    const recipientIds: string[] = [];
    if (report.submittedById) recipientIds.push(String(report.submittedById));
    if (report.employeeId) {
      const employee = await Employee.findById(report.employeeId)
        .select("userId")
        .lean();
      if (employee?.userId) recipientIds.push(String(employee.userId));
    }
    await notifyUsers({
      userIds: recipientIds,
      type: data.status === "approved" ? "report_review" : "report_correction",
      title: report.title || "Daily report",
      body:
        data.status === "approved"
          ? `${session.name} approved your report`
          : `${session.name} requested corrections on your report`,
      reportId: String(report._id),
      excludeUserId: session.userId,
    });
  }

  return jsonSuccess(mapDailyReport(report));
});

export const DELETE = requireDelete(async (_request: NextRequest, context: ApiContext) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Report not found", { status: 404 });
  }

  const report = await DailyReport.findByIdAndDelete(id);
  if (!report) {
    return jsonError("Report not found", { status: 404 });
  }

  return jsonSuccess({ id });
});
