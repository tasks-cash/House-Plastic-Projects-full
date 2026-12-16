import type { NextRequest } from "next/server";
import { parseJsonBody, requireModuleRead, requireModuleWrite } from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { audit } from "@/lib/audit";
import { notifyUsers } from "@/lib/chat";
import { employeeUserIds } from "@/lib/chat-api";
import { mapTask } from "@/lib/mappers";
import { formatZodError, taskSchema } from "@/lib/validations";
import Task from "@/models/Task";

export const GET = requireModuleRead("tasks", async (request: NextRequest) => {
  const { searchParams } = request.nextUrl;
  const search = searchParams.get("search")?.trim();
  const status = searchParams.get("status");
  const priority = searchParams.get("priority");
  const category = searchParams.get("category");
  const assignedToId = searchParams.get("assignedToId");
  const greenhouseId = searchParams.get("greenhouseId");
  const seasonId = searchParams.get("seasonId");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (greenhouseId) filter.greenhouseId = greenhouseId;
  if (seasonId) filter.seasonId = seasonId;
  if (assignedToId) {
    filter.$or = [{ assignedToId }, { assignedToIds: assignedToId }];
  }
  if (from || to) {
    filter.dueTime = {};
    if (from) (filter.dueTime as Record<string, Date>)["$gte"] = new Date(from);
    if (to) (filter.dueTime as Record<string, Date>)["$lte"] = new Date(to);
  }
  if (search) {
    filter.$and = [
      {
        $or: [
          { title: { $regex: search, $options: "i" } },
          { assignedTo: { $regex: search, $options: "i" } },
          { description: { $regex: search, $options: "i" } },
        ],
      },
    ];
  }

  const tasks = await Task.find(filter).sort({ dueTime: 1 }).limit(1000).lean();
  return jsonSuccess(tasks.map((t) => mapTask(t)));
});

export const POST = requireModuleWrite("tasks", async (request, _context, session) => {
  const body = await parseJsonBody(request);
  const parsed = taskSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  const data = parsed.data;
  const assignedToIds = [
    ...new Set(
      [data.assignedToId, ...(data.assignedToIds ?? [])].filter(Boolean) as string[]
    ),
  ];

  const task = await Task.create({
    title: data.title,
    description: data.description,
    category: data.category,
    assignedTo: data.assignedTo,
    assignedToId: data.assignedToId,
    assignedToIds,
    greenhouse: data.greenhouse,
    greenhouseId: data.greenhouseId,
    seasonId: data.seasonId,
    priority: data.priority,
    status: data.status,
    dueTime: new Date(data.dueTime),
    createdBy: data.createdBy ?? session.name,
    createdById: data.createdById ?? session.userId,
  });

  // Notify assigned employees (only those with application accounts).
  const recipientIds = await employeeUserIds(assignedToIds);
  await notifyUsers({
    userIds: recipientIds,
    type: "task_assigned",
    title: task.title,
    body: `${session.name} assigned you a task`,
    taskId: String(task._id),
    excludeUserId: session.userId,
  });

  await audit({
    session,
    action: "create",
    entity: "task",
    entityId: String(task._id),
    after: mapTask(task),
  });

  return jsonSuccess(mapTask(task), { status: 201 });
});
