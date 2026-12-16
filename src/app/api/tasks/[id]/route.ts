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
import { mapTask } from "@/lib/mappers";
import { formatZodError, taskUpdateSchema } from "@/lib/validations";
import Task from "@/models/Task";
import Employee from "@/models/Employee";

export const GET = requireAuth(async (_request: NextRequest, context: ApiContext) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Task not found", { status: 404 });
  }

  const task = await Task.findById(id).lean();
  if (!task) {
    return jsonError("Task not found", { status: 404 });
  }

  return jsonSuccess(mapTask(task));
});

export const PUT = requireModuleWrite("tasks", async (request: NextRequest, context: ApiContext) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Task not found", { status: 404 });
  }

  const task = await Task.findById(id);
  if (!task) {
    return jsonError("Task not found", { status: 404 });
  }

  const body = await parseJsonBody(request);
  const parsed = taskUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  const data = parsed.data;

  const previousAssignees = new Set(
    [
      ...(task.assignedToId ? [String(task.assignedToId)] : []),
      ...(task.assignedToIds ?? []).map((x) => String(x)),
    ].filter(Boolean)
  );

  if (data.title !== undefined) task.title = data.title;
  if (data.description !== undefined) task.description = data.description;
  if (data.assignedTo !== undefined) task.assignedTo = data.assignedTo;
  if (data.assignedToId !== undefined) task.assignedToId = data.assignedToId as never;
  if (data.assignedToIds !== undefined) {
    task.assignedToIds = [
      ...new Set(
        [data.assignedToId, ...(data.assignedToIds ?? [])].filter(Boolean) as string[]
      ),
    ] as never;
  }
  if (data.category !== undefined) task.category = data.category;
  if (data.greenhouse !== undefined) task.greenhouse = data.greenhouse;
  if (data.greenhouseId !== undefined) task.greenhouseId = data.greenhouseId as never;
  if (data.seasonId !== undefined) task.seasonId = data.seasonId as never;
  if (data.priority !== undefined) task.priority = data.priority;
  if (data.status !== undefined) {
    task.status = data.status;
    // Track completion time explicitly — reports mentioning a task never
    // change its status implicitly.
    if (data.status === "done" && !task.completedAt) task.completedAt = new Date();
    if (data.status !== "done") task.completedAt = undefined;
  }
  if (data.dueTime) task.dueTime = new Date(data.dueTime);

  await task.save();

  // Notify employees newly assigned to the task.
  const currentAssignees = new Set(
    [
      ...(task.assignedToId ? [String(task.assignedToId)] : []),
      ...(task.assignedToIds ?? []).map((x) => String(x)),
    ].filter(Boolean)
  );
  const added = [...currentAssignees].filter((x) => !previousAssignees.has(x));
  if (added.length > 0) {
    const employees = await Employee.find({ _id: { $in: added } })
      .select("userId")
      .lean();
    await notifyUsers({
      userIds: employees.map((e) => (e.userId ? String(e.userId) : "")).filter(Boolean),
      type: "task_assigned",
      title: task.title,
      body: `You were assigned to task: ${task.title}`,
      taskId: String(task._id),
    });
  }

  return jsonSuccess(mapTask(task));
});

export const DELETE = requireDelete(async (_request: NextRequest, context: ApiContext) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Task not found", { status: 404 });
  }

  const task = await Task.findByIdAndDelete(id);
  if (!task) {
    return jsonError("Task not found", { status: 404 });
  }

  return jsonSuccess({ id });
});
