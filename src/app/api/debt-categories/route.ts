import type { NextRequest } from "next/server";
import { parseJsonBody, requireModuleRead, requireModuleWrite } from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { audit } from "@/lib/audit";
import { ensureDefaultCategories } from "@/lib/categories";
import { mapDebtCategory } from "@/lib/mappers";
import { debtCategorySchema, formatZodError } from "@/lib/validations";
import DebtCategory from "@/models/DebtCategory";
import Debt from "@/models/Debt";

export const GET = requireModuleRead("debt-categories", async (request: NextRequest) => {
  // Idempotent defaults: only missing categories are inserted, never modified.
  await ensureDefaultCategories();

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const active = request.nextUrl.searchParams.get("active");
  const direction = request.nextUrl.searchParams.get("direction");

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
  if (direction) filter.direction = { $in: [direction, "both"] };

  const categories = await DebtCategory.find(filter).sort({ order: 1, nameEn: 1 }).lean();

  const usage = new Map<string, number>();
  const counts = await Debt.aggregate<{ _id: string | null; count: number }>([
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
      mapDebtCategory(
        cat,
        usage.get(String(cat._id)) ??
          (cat.legacyKey ? usage.get(cat.legacyKey) ?? 0 : 0)
      )
    )
  );
});

export const POST = requireModuleWrite("debt-categories", async (request, _context, session) => {
  const body = await parseJsonBody(request);
  const parsed = debtCategorySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  if (parsed.data.parentId) {
    const parent = await DebtCategory.findById(parsed.data.parentId).lean();
    if (!parent) return jsonError("Parent category not found", { status: 404 });
  }

  const category = await DebtCategory.create({
    ...parsed.data,
    createdBy: session.userId,
  });

  await audit({
    session,
    action: "create",
    entity: "debt-category",
    entityId: String(category._id),
    after: parsed.data,
  });

  return jsonSuccess(mapDebtCategory(category), { status: 201 });
});