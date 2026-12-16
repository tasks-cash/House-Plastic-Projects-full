
import {
  isValidObjectId,
  parseJsonBody,
  requireDelete,
  requireModuleRead,
  requireModuleWrite,
  resolveRouteId,
  type ApiContext,
} from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { audit } from "@/lib/audit";
import { mapDebtCategory } from "@/lib/mappers";
import { debtCategoryUpdateSchema, formatZodError } from "@/lib/validations";
import DebtCategory from "@/models/DebtCategory";
import Debt from "@/models/Debt";

async function usageCount(id: string, legacyKey?: string): Promise<number> {
  const or: Record<string, unknown>[] = [{ categoryId: id }];
  if (legacyKey) or.push({ category: legacyKey });
  return Debt.countDocuments({ $or: or });
}

export const GET = requireModuleRead("debt-categories", async (_request, context: ApiContext) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Category not found", { status: 404 });
  }
  const category = await DebtCategory.findById(id).lean();
  if (!category) return jsonError("Category not found", { status: 404 });
  return jsonSuccess(mapDebtCategory(category, await usageCount(id, category.legacyKey)));
});

export const PUT = requireModuleWrite("debt-categories", async (request, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Category not found", { status: 404 });
  }
  const category = await DebtCategory.findById(id);
  if (!category) return jsonError("Category not found", { status: 404 });

  const body = await parseJsonBody(request);
  const parsed = debtCategoryUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  if (parsed.data.parentId) {
    if (parsed.data.parentId === id) {
      return jsonError("A category cannot be its own parent", { status: 400 });
    }
    const parent = await DebtCategory.findById(parsed.data.parentId).lean();
    if (!parent) return jsonError("Parent category not found", { status: 404 });
  }

  const before = category.toObject();
  Object.assign(category, parsed.data);
  await category.save();

  await audit({
    session,
    action: "update",
    entity: "debt-category",
    entityId: id,
    before,
    after: category.toObject(),
  });

  return jsonSuccess(mapDebtCategory(category, await usageCount(id, category.legacyKey)));
});

/**
 * Deletion is blocked while debts reference the category — existing records
 * must retain their historical classification. Archive via PUT instead.
 */
export const DELETE = requireDelete(async (_request, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Category not found", { status: 404 });
  }
  const category = await DebtCategory.findById(id);
  if (!category) return jsonError("Category not found", { status: 404 });

  const used = await usageCount(id, category.legacyKey);
  if (used > 0) {
    return jsonError(
      `Category is referenced by ${used} debt record(s). Archive it instead of deleting.`,
      { status: 409, details: { code: "in_use", usageCount: used } }
    );
  }

  const children = await DebtCategory.countDocuments({ parentId: id });
  if (children > 0) {
    return jsonError("Category has sub-categories. Remove or reassign them first.", {
      status: 409,
      details: { code: "has_children" },
    });
  }

  await DebtCategory.deleteOne({ _id: id });
  await audit({
    session,
    action: "delete",
    entity: "debt-category",
    entityId: id,
    before: category.toObject(),
  });
  return jsonSuccess({ id });
});