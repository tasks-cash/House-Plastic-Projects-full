import ExpenseCategory from "@/models/ExpenseCategory";
import DebtCategory from "@/models/DebtCategory";

export interface DefaultCategorySeed {
  nameAr: string;
  nameEn: string;
  legacyKey?: string;
  code?: string;
  order: number;
  children?: DefaultCategorySeed[];
}

/**
 * Starter structure (editable by the owner at any time — these are examples,
 * not a fixed list). Leaf entries carry `legacyKey` so records created before
 * category management existed keep a meaningful, stable classification.
 */
export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategorySeed[] = [
  {
    nameAr: "الوقود والطاقة",
    nameEn: "Fuel and Energy",
    code: "FUEL_ENERGY",
    order: 10,
    children: [
      { nameAr: "المازوت / الديزل", nameEn: "Diesel / Mazout", legacyKey: "fuel", order: 10 },
      { nameAr: "الكهرباء", nameEn: "Electricity", legacyKey: "electricity", order: 20 },
      { nameAr: "الماء", nameEn: "Water", legacyKey: "water", order: 30 },
    ],
  },
  {
    nameAr: "مصاريف العمال",
    nameEn: "Employee Expenses",
    code: "EMPLOYEE",
    order: 20,
    children: [
      { nameAr: "العمال / الأجور", nameEn: "Workers / Wages", legacyKey: "workers", order: 10 },
    ],
  },
  {
    nameAr: "المصاريف الزراعية",
    nameEn: "Agricultural Expenses",
    code: "AGRI",
    order: 30,
    children: [
      { nameAr: "البذر", nameEn: "Seeds", legacyKey: "seeds", order: 10 },
      { nameAr: "الأدوية الزراعية", nameEn: "Agricultural Treatments", legacyKey: "medicine", order: 20 },
      { nameAr: "الأسمدة", nameEn: "Fertilizers", legacyKey: "fertilizer", order: 30 },
      { nameAr: "الري", nameEn: "Irrigation", legacyKey: "irrigation", order: 40 },
    ],
  },
  {
    nameAr: "الصيانة",
    nameEn: "Maintenance",
    code: "MAINT",
    order: 40,
    children: [
      { nameAr: "الصيانة", nameEn: "Maintenance", legacyKey: "maintenance", order: 10 },
      { nameAr: "البلاستيك", nameEn: "Plastic Covers", legacyKey: "plastic", order: 20 },
      { nameAr: "الخيوط", nameEn: "Strings", legacyKey: "strings", order: 30 },
      { nameAr: "المعدات", nameEn: "Equipment", legacyKey: "equipment", order: 40 },
    ],
  },
  {
    nameAr: "النقل",
    nameEn: "Transportation",
    code: "TRANSPORT",
    order: 50,
    children: [
      { nameAr: "النقل", nameEn: "Transport", legacyKey: "transport", order: 10 },
      { nameAr: "الصناديق", nameEn: "Boxes", legacyKey: "boxes", order: 20 },
    ],
  },
  {
    nameAr: "البيوت البلاستيكية",
    nameEn: "Greenhouse",
    code: "GREENHOUSE",
    order: 60,
    children: [
      { nameAr: "البيوت البلاستيكية", nameEn: "Greenhouse", legacyKey: "greenhouse", order: 10 },
    ],
  },
  {
    nameAr: "مصاريف أخرى",
    nameEn: "Other Expenses",
    code: "OTHER",
    order: 70,
    children: [
      { nameAr: "مصاريف متنوعة", nameEn: "Miscellaneous", legacyKey: "other", order: 10 },
    ],
  },
];

export const DEFAULT_DEBT_CATEGORIES: DefaultCategorySeed[] = [
  {
    nameAr: "ديون العملاء",
    nameEn: "Customer Debts",
    code: "CUSTOMER",
    order: 10,
    children: [
      { nameAr: "مبيعات الطماطم", nameEn: "Tomato Sales", legacyKey: "investment", order: 10 },
      { nameAr: "منتجات زراعية أخرى", nameEn: "Other Agricultural Product Sales", order: 20 },
    ],
  },
  {
    nameAr: "ديون الموردين",
    nameEn: "Supplier Debts",
    code: "SUPPLIER",
    order: 20,
    children: [
      { nameAr: "الأسمدة", nameEn: "Fertilizers", order: 10 },
      { nameAr: "الأدوية الزراعية", nameEn: "Agricultural Treatments", order: 20 },
      { nameAr: "الوقود", nameEn: "Fuel", order: 30 },
      { nameAr: "المعدات", nameEn: "Equipment", order: 40 },
      { nameAr: "النقل", nameEn: "Transportation", order: 50 },
      { nameAr: "ديون خاصة", nameEn: "Private", legacyKey: "private", order: 60 },
    ],
  },
];

/** Loose shape shared by both category models (avoids union-call issues). */
type CategoryModelLike = {
  findOne: (filter: Record<string, unknown>) => {
    lean: () => Promise<{ _id: unknown } | null>;
  };
  create: (doc: Record<string, unknown>) => Promise<{ _id: unknown }>;
};

async function insertTree(
  seeds: DefaultCategorySeed[],
  direction: "expense" | "debt",
  parentId?: string,
  createdBy?: string
): Promise<number> {
  let created = 0;
  for (const seed of seeds) {
    const Model = (
      direction === "expense" ? ExpenseCategory : DebtCategory
    ) as unknown as CategoryModelLike;
    const filter = seed.legacyKey
      ? { legacyKey: seed.legacyKey }
      : { nameEn: seed.nameEn, ...(parentId ? { parentId } : {}) };
    const existing = await Model.findOne(filter).lean();
    let id: string | undefined = existing ? String(existing._id) : undefined;
    if (!existing) {
      const doc = await Model.create({
        nameAr: seed.nameAr,
        nameEn: seed.nameEn,
        code: seed.code ?? "",
        legacyKey: seed.legacyKey,
        order: seed.order,
        isActive: true,
        ...(parentId ? { parentId } : {}),
        ...(createdBy ? { createdBy } : {}),
      });
      id = String(doc._id);
      created += 1;
    }
    if (seed.children && id) {
      created += await insertTree(seed.children, direction, id, createdBy);
    }
  }
  return created;
}

/**
 * Idempotent default-category seeding. Existing records are never modified —
 * only missing default categories are inserted. Safe to call repeatedly.
 */
export async function ensureDefaultCategories(createdBy?: string): Promise<void> {
  await insertTree(DEFAULT_EXPENSE_CATEGORIES, "expense", undefined, createdBy);
  await insertTree(DEFAULT_DEBT_CATEGORIES, "debt", undefined, createdBy);
}

export interface CategoryNameRef {
  nameAr: string;
  nameEn: string;
  legacyKey?: string;
  parentId?: string;
}

export async function loadExpenseCategoryNames(): Promise<Map<string, CategoryNameRef>> {
  const docs = await ExpenseCategory.find({}).lean();
  const map = new Map<string, CategoryNameRef>();
  for (const d of docs) {
    map.set(String(d._id), {
      nameAr: d.nameAr,
      nameEn: d.nameEn,
      legacyKey: d.legacyKey,
      parentId: d.parentId ? String(d.parentId) : undefined,
    });
  }
  return map;
}

export async function loadDebtCategoryNames(): Promise<Map<string, CategoryNameRef>> {
  const docs = await DebtCategory.find({}).lean();
  const map = new Map<string, CategoryNameRef>();
  for (const d of docs) {
    map.set(String(d._id), {
      nameAr: d.nameAr,
      nameEn: d.nameEn,
      legacyKey: d.legacyKey,
      parentId: d.parentId ? String(d.parentId) : undefined,
    });
  }
  return map;
}

/**
 * Attach resolved bilingual category names to mapped expenses.
 * Category docs are keyed by id; legacy rows fall back to their legacy key.
 */
export function attachExpenseCategoryNames<
  T extends { categoryId: string; category: string; categoryNameAr: string; categoryNameEn: string },
>(mapped: T[], names: Map<string, CategoryNameRef>): T[] {
  return mapped.map((m) => {
    const ref = (m.categoryId && names.get(m.categoryId)) || names.get(m.category) || null;
    return ref ? { ...m, categoryNameAr: ref.nameAr, categoryNameEn: ref.nameEn } : m;
  });
}

/** Same as attachExpenseCategoryNames but for debts. */
export function attachDebtCategoryNames<
  T extends { categoryId: string; category: string; categoryNameAr: string; categoryNameEn: string },
>(mapped: T[], names: Map<string, CategoryNameRef>): T[] {
  return attachExpenseCategoryNames(mapped, names);
}