import type { NextRequest } from "next/server";
import { isValidObjectId, parseJsonBody, requireModuleRead, requireModuleWrite } from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import {
  assertMember,
  toConversationView,
  type ConversationView,
} from "@/lib/chat";
import {
  chatErrorResponse,
  employeeUserIds,
  enrichConversationViews as enrich,
  supervisorUserIds,
} from "@/lib/chat-api";
import { conversationCreateSchema, formatZodError } from "@/lib/validations";
import Conversation from "@/models/Conversation";
import Task from "@/models/Task";
import DailyReport from "@/models/DailyReport";
import User from "@/models/User";

/**
 * List conversations the caller participates in. Visibility is strictly
 * membership-scoped on the server — unrelated conversations never leak.
 */
export const GET = requireModuleRead("messages", async (request: NextRequest, _context, session) => {
  const { searchParams } = request.nextUrl;
  const type = searchParams.get("type");
  const search = searchParams.get("search")?.trim();
  const taskId = searchParams.get("taskId");
  const reportId = searchParams.get("reportId");

  const filter: Record<string, unknown> = {
    "members.userId": session.userId,
    isArchived: false,
  };
  if (type) filter.type = type;
  if (taskId && isValidObjectId(taskId)) filter.relatedTaskId = taskId;
  if (reportId && isValidObjectId(reportId)) filter.relatedReportId = reportId;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
      { lastMessagePreview: { $regex: search, $options: "i" } },
    ];
  }

  const conversations = await Conversation.find(filter)
    .sort({ lastMessageAt: -1, createdAt: -1 })
    .limit(200)
    .lean();

  const views: ConversationView[] = [];
  for (const c of conversations) {
    views.push(
      await toConversationView(c as never, session.userId)
    );
  }
  return jsonSuccess(await enrich(views));
});

export const POST = requireModuleWrite("messages", async (request, _context, session) => {
  const body = await parseJsonBody(request);
  const parsed = conversationCreateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }
  const data = parsed.data;

  try {
    if (data.type === "general") {
      // One company-wide work chat; created on first request.
      const existing = await Conversation.findOne({ type: "general", isArchived: false });
      if (existing) {
        return jsonSuccess((await enrich([await toConversationView(existing, session.userId)]))[0]);
      }
      const conversation = await Conversation.create({
        type: "general",
        name: data.name || "General Work Chat",
        description: data.description,
        createdBy: session.userId,
        members: [
          { userId: session.userId, role: "admin", joinedAt: new Date(), lastReadAt: new Date() },
        ],
      });
      return jsonSuccess(
        (await enrich([await toConversationView(conversation, session.userId)]))[0],
        { status: 201 }
      );
    }

    if (data.type === "private") {
      const otherId = data.memberUserIds[0];
      if (!otherId || !isValidObjectId(otherId)) {
        return jsonError("Select the employee to message", { status: 400 });
      }
      if (otherId === session.userId) {
        return jsonError("You cannot start a direct conversation with yourself", { status: 400 });
      }
      const other = await User.findById(otherId).lean();
      if (!other || !other.isActive) {
        return jsonError("Employee account not found", { status: 404 });
      }

      // Reuse the existing direct conversation — never create duplicates.
      const existing = await Conversation.findOne({
        type: "private",
        isArchived: false,
        $and: [{ "members.userId": session.userId }, { "members.userId": otherId }],
      });
      if (existing) {
        return jsonSuccess((await enrich([await toConversationView(existing, session.userId)]))[0]);
      }

      const conversation = await Conversation.create({
        type: "private",
        name: "",
        createdBy: session.userId,
        members: [
          { userId: session.userId, role: "member", joinedAt: new Date(), lastReadAt: new Date() },
          { userId: otherId, role: "member", joinedAt: new Date(), lastReadAt: new Date(0) },
        ],
      });
      return jsonSuccess(
        (await enrich([await toConversationView(conversation, session.userId)]))[0],
        { status: 201 }
      );
    }

    if (data.type === "group") {
      const memberIds = [...new Set([session.userId, ...data.memberUserIds])];
      const users = await User.find({ _id: { $in: memberIds }, isActive: true })
        .select("_id")
        .lean();
      const conversation = await Conversation.create({
        type: "group",
        name: data.name,
        description: data.description,
        createdBy: session.userId,
        members: users.map((u) => ({
          userId: u._id,
          role: String(u._id) === session.userId ? "admin" : "member",
          joinedAt: new Date(),
          lastReadAt: String(u._id) === session.userId ? new Date() : new Date(0),
        })),
      });
      return jsonSuccess(
        (await enrich([await toConversationView(conversation, session.userId)]))[0],
        { status: 201 }
      );
    }

    if (data.type === "task") {
      const task = await Task.findById(data.relatedTaskId).lean();
      if (!task) return jsonError("Task not found", { status: 404 });

      const existing = await Conversation.findOne({
        type: "task",
        relatedTaskId: data.relatedTaskId,
      });
      if (existing) {
        assertMember(existing, session.userId);
        return jsonSuccess((await enrich([await toConversationView(existing, session.userId)]))[0]);
      }

      const assigneeIds = [
        ...(task.assignedToId ? [String(task.assignedToId)] : []),
        ...(task.assignedToIds ?? []).map((id) => String(id)),
      ];
      const memberIds = [
        ...new Set([
          session.userId,
          ...(task.createdById ? [String(task.createdById)] : []),
          ...(await employeeUserIds(assigneeIds)),
          ...(await supervisorUserIds()),
        ]),
      ];

      const conversation = await Conversation.create({
        type: "task",
        name: data.name || task.title,
        description: data.description,
        createdBy: session.userId,
        relatedTaskId: data.relatedTaskId,
        members: memberIds.map((id) => ({
          userId: id,
          role: id === session.userId ? "admin" : "member",
          joinedAt: new Date(),
          lastReadAt: id === session.userId ? new Date() : new Date(0),
        })),
      });
      return jsonSuccess(
        (await enrich([await toConversationView(conversation, session.userId)]))[0],
        { status: 201 }
      );
    }

    // type === "report"
    const report = await DailyReport.findById(data.relatedReportId).lean();
    if (!report) return jsonError("Report not found", { status: 404 });

    const existingReportConv = await Conversation.findOne({
      type: "report",
      relatedReportId: data.relatedReportId,
    });
    if (existingReportConv) {
      assertMember(existingReportConv, session.userId);
      return jsonSuccess(
        (await enrich([await toConversationView(existingReportConv, session.userId)]))[0]
      );
    }

    const reportMemberIds = [
      ...new Set([
        session.userId,
        ...(report.submittedById ? [String(report.submittedById)] : []),
        ...(await employeeUserIds(report.employeeId ? [String(report.employeeId)] : [])),
        ...(await supervisorUserIds()),
      ]),
    ];

    const reportConversation = await Conversation.create({
      type: "report",
      name: data.name || report.title || "Report discussion",
      description: data.description,
      createdBy: session.userId,
      relatedReportId: data.relatedReportId,
      members: reportMemberIds.map((id) => ({
        userId: id,
        role: id === session.userId ? "admin" : "member",
        joinedAt: new Date(),
        lastReadAt: id === session.userId ? new Date() : new Date(0),
      })),
    });
    return jsonSuccess(
      (await enrich([await toConversationView(reportConversation, session.userId)]))[0],
      { status: 201 }
    );
  } catch (error) {
    return chatErrorResponse(error);
  }
});