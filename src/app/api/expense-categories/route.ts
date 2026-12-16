import type { NextRequest } from "next/server";
import { parseJsonBody, requireModuleRead, requireModuleWrite } from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { audit } from "@/lib/audit";
import { ensureDefaultCategories } from "@/lib/categories";
import { mapExpenseCategory } from "@/lib/mappers";
import { expenseCategorySchema, formatZodError } from "@/lib/validations";
import ExpenseCategory from "@/models/ExpenseCategory";
import Expense from "@/models/Expense";

export const GET = requireModuleRead("expense-categories", async (request: NextRequest) => {
  // Idempotent defaults: only missing categories are inserted, never modified.
  await ensureDefaultCategories();

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const active = request.nextUrl.searchParams.get("active");
  const parentId = request.nextUrl.searchParams.get("parentId");

  const filter: Record<string, unknown> = {};
  if (search) {
    filter.$or = [
      { nameAr: { $regex: search, $options: "i" } },
      { nameEn: { $regex: search, $options: "i" } },
      { code: { $regex: search, $options: "i" } },
    ];
  }
  if (active === "true") filter.isActive = true;
  if (active === "false") filter.isActive = false;
  if (parentId) filter.parentId = parentId;

  const categories = await ExpenseCategory.find(filter).sort({ order: 1, nameEn: 1 }).lean();

  // Usage counts: how many expenses reference each category (by id or legacy key).
  const usage = new Map<string, number>();
  const counts = await Expense.aggregate<{ _id: string | null; count: number }>([
    {
      $group: {
        _id: { $ifNull: ["$categoryId", "$category"] },
        count: { $sum: 1 },
      },
    },
  ]);
  for (const c of counts) {
    if (c._id !== null && c._id !== undefined) usage.set(String(c._id), c.count);
  }

  return jsonSuccess(
    categories.map((cat) =>
      mapExpenseCategory(
        cat,
        usage.get(String(cat._id)) ??
          (cat.legacyKey ? usage.get(cat.legacyKey) ?? 0 : 0)
      )
    )
  );
});

export const POST = requireModuleWrite("expense-categories", async (request, _context, session) => {
  const body = await parseJsonBody(request);
  const parsed = expenseCategorySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  if (parsed.data.parentId) {
    const parent = await ExpenseCategory.findById(parsed.data.parentId).lean();
    if (!parent) return jsonError("Parent category not found", { status: 404 });
  }

  const category = await ExpenseCategory.create({
    ...parsed.data,
    createdBy: session.userId,
  });

  await audit({
    session,
    action: "create",
    entity: "expense-category",
    entityId: String(category._id),
    after: parsed.data,
  });

  return jsonSuccess(mapExpenseCategory(category), { status: 201 });
});