import { z } from "zod";
import {
  ALLOCATION_METHODS,
  CONVERSATION_TYPES,
  CROP_CYCLE_STATUSES,
  DEBT_DIRECTIONS,
  DEBT_STATUSES,
  EMPLOYEE_ROLES,
  EMPLOYEE_STATUSES,
  EMPLOYMENT_TYPES,
  EXPENSE_FREQUENCIES,
  EXPENSE_PAYMENT_STATUSES,
  EXPENSE_TYPES,
  GREENHOUSE_STATUSES,
  LOGIN_METHODS,
  PAYMENT_KINDS,
  PAYMENT_METHODS,
  REPORT_STATUSES,
  SALARY_TYPES,
  SALE_STATUSES,
  SEASON_STATUSES,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  USER_ROLES,
} from "@/lib/constants";

const objectIdString = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid id")
  .optional();

const dateString = z
  .string()
  .min(1, "Date is required")
  .refine((value: string) => !Number.isNaN(Date.parse(value)), "Invalid date");

const nonNegativeNumber = z.coerce.number().min(0);
const positiveNumber = z.coerce.number().positive();

export const loginSchema = z.object({
  method: z.enum(LOGIN_METHODS),
  identifier: z.string().min(1, "Identifier is required"),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;

const mediaProofItemSchema = z.object({
  url: z.string().min(1),
  type: z.enum(["image", "video"]),
  filename: z.string().min(1),
  uploadedAt: z.string().optional(),
});

const optionalGreenhouse = z
  .string()
  .max(120)
  .optional()
  .transform((v) => (v === "" || v === undefined ? undefined : v));

const optionalId = objectIdString;

export const saleSchema = z
  .object({
    date: dateString,
    client: z.string().max(200).optional().default(""),
    greenhouse: optionalGreenhouse,
    greenhouseId: optionalId,
    seasonId: optionalId,
    cropCycleId: optionalId,
    product: z.string().min(1, "Product is required").max(120),
    weight: positiveNumber,
    unit: z.string().min(1, "Unit is required").max(40),
    pricePerUnit: nonNegativeNumber,
    discount: nonNegativeNumber.default(0),
    paid: nonNegativeNumber.default(0),
    paymentMethod: z.enum(PAYMENT_METHODS).optional().default("cash"),
    notes: z.string().max(2000).optional().default(""),
    status: z.enum(SALE_STATUSES).optional(),
    // Media proof is optional so historical records can be entered without
    // invented documentation.
    mediaProof: z.array(mediaProofItemSchema).default([]),
  })
  .refine((data) => data.discount <= data.weight * data.pricePerUnit, {
    message: "Discount cannot exceed the sale subtotal.",
    path: ["discount"],
  });

export const saleUpdateSchema = z.object({
  id: objectIdString,
  date: dateString.optional(),
  client: z.string().max(200).optional(),
  greenhouse: optionalGreenhouse,
  greenhouseId: optionalId,
  seasonId: optionalId,
  cropCycleId: optionalId,
  product: z.string().min(1).max(120).optional(),
  weight: positiveNumber.optional(),
  unit: z.string().min(1).max(40).optional(),
  pricePerUnit: nonNegativeNumber.optional(),
  discount: nonNegativeNumber.optional(),
  paid: nonNegativeNumber.optional(),
  notes: z.string().max(2000).optional(),
  status: z.enum(SALE_STATUSES).optional(),
  mediaProof: z.array(mediaProofItemSchema).optional(),
});

export type SaleInput = z.infer<typeof saleSchema>;
export type SaleUpdateInput = z.infer<typeof saleUpdateSchema>;

export const debtSchema = z.object({
  date: dateString,
  person: z.string().min(1, "Person is required").max(200),
  contact: z.string().max(50).optional().default(""),
  /** Legacy key kept for backward compatibility (plain string). */
  category: z.string().max(60).optional().default(""),
  categoryId: objectIdString,
  direction: z.enum(DEBT_DIRECTIONS),
  source: z.string().min(1, "Source is required").max(300),
  amount: positiveNumber,
  paid: nonNegativeNumber.default(0),
  dueDate: dateString.optional().nullable(),
  status: z.enum(DEBT_STATUSES).optional(),
  notes: z.string().max(2000).optional().default(""),
  relatedSaleId: objectIdString,
  relatedExpenseId: objectIdString,
  seasonId: objectIdString,
});

export const debtUpdateSchema = debtSchema.partial().extend({
  id: objectIdString,
});

export type DebtInput = z.infer<typeof debtSchema>;
export type DebtUpdateInput = z.infer<typeof debtUpdateSchema>;

export const expenseBaseSchema = z.object({
  date: dateString,
  /** Legacy key kept for backward compatibility (plain string). */
  category: z.string().max(60).optional().default(""),
  categoryId: objectIdString,
  expenseType: z.enum(EXPENSE_TYPES).optional().default("operational"),
  frequency: z.enum(EXPENSE_FREQUENCIES).optional().default("one_time"),
  title: z.string().min(1, "Title is required").max(300),
  supplier: z.string().max(200).optional().default(""),
  amount: positiveNumber,
  paid: nonNegativeNumber.optional(),
  payment: z.enum(PAYMENT_METHODS),
  status: z.enum(EXPENSE_PAYMENT_STATUSES).optional(),
  greenhouse: z.string().max(120).optional(),
  greenhouseId: objectIdString,
  seasonId: objectIdString,
  cropCycleId: objectIdString,
  employeeId: objectIdString,
  responsibleEmployeeId: objectIdString,
  approvedById: objectIdString,
  receiptAttachmentId: objectIdString,
  allocations: z
    .array(
      z.object({
        greenhouse: z.string().max(120).optional().default(""),
        greenhouseId: objectIdString,
        method: z.enum(ALLOCATION_METHODS).default("amount"),
        amount: nonNegativeNumber.default(0),
        percent: z.coerce.number().min(0).max(100).optional(),
      })
    )
    .max(50)
    .optional()
    .default([]),
  notes: z.string().max(2000).optional().default(""),
});

export const expenseSchema = expenseBaseSchema
  .refine((data) => Boolean(data.categoryId || data.category), {
    message: "Category is required",
    path: ["categoryId"],
  })
  .refine((data) => data.paid === undefined || data.paid <= data.amount, {
    message: "Paid amount cannot exceed the total amount",
    path: ["paid"],
  })
  .refine(
    (data) =>
      !data.allocations ||
      data.allocations.length === 0 ||
      Math.abs(
        data.allocations.reduce((sum, a) => sum + (a.amount ?? 0), 0) - data.amount
      ) < 0.01,
    {
      message: "Allocation amounts must reconcile to the expense total",
      path: ["allocations"],
    }
  );

export const expenseUpdateSchema = expenseBaseSchema.partial().extend({
  id: objectIdString,
});

export type ExpenseInput = z.infer<typeof expenseSchema>;
export type ExpenseUpdateInput = z.infer<typeof expenseUpdateSchema>;

const optionalEmployeeGreenhouse = z
  .string()
  .max(120)
  .optional()
  .transform((v) => (v === "" || v === undefined ? undefined : v));

const optionalEmail = z
  .string()
  .max(200)
  .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Invalid email");

const employeeBaseFields = {
  name: z.string().min(1, "Name is required").max(200),
  email: optionalEmail.optional().default(""),
  username: z.string().max(50).optional().default(""),
  phone: z.string().max(30).optional().default(""),
  password: z.string().max(200).optional().default(""),
  jobTitle: z.string().max(120).optional().default(""),
  role: z.enum(EMPLOYEE_ROLES),
  status: z.enum(EMPLOYEE_STATUSES),
  employmentType: z.enum(EMPLOYMENT_TYPES).optional().default("full_time"),
  startDate: dateString.optional().nullable(),
  salaryType: z.enum(SALARY_TYPES).optional().default("monthly"),
  salaryAmount: nonNegativeNumber.optional().default(0),
  assignedGreenhouse: optionalEmployeeGreenhouse,
  responsibilities: z.string().max(4000).optional().default(""),
  notes: z.string().max(2000).optional().default(""),
  userId: objectIdString,
};

const employeeIdentifierRefine = <T extends z.ZodTypeAny>(schema: T) =>
  schema
    .refine(
      (data: { email?: string; username?: string; phone?: string }) => {
        const email = data.email?.trim();
        const username = data.username?.trim();
        const phone = data.phone?.trim();
        return Boolean(email || username || phone);
      },
      {
        message: "At least one of email, username, or phone is required.",
        path: ["email"],
      }
    )
    .refine(
      (data: { password?: string; email?: string; username?: string; phone?: string }) => {
        const password = data.password?.trim();
        if (!password) return true;
        return password.length >= 8;
      },
      { message: "Password must be at least 8 characters", path: ["password"] }
    )
    .refine(
      (data: { username?: string }) => {
        const username = data.username?.trim();
        if (!username) return true;
        return username.length >= 2;
      },
      { message: "Username must be at least 2 characters", path: ["username"] }
    );

export const employeeSchema = employeeIdentifierRefine(z.object(employeeBaseFields));

export const employeeUpdateSchema = z
  .object({
    id: objectIdString,
    name: z.string().min(1, "Name is required").max(200).optional(),
    email: optionalEmail.optional(),
    username: z.string().max(50).optional(),
    phone: z.string().max(30).optional(),
    password: z.string().min(8, "Password must be at least 8 characters").optional().or(z.literal("")),
    jobTitle: z.string().max(120).optional(),
    role: z.enum(EMPLOYEE_ROLES).optional(),
    status: z.enum(EMPLOYEE_STATUSES).optional(),
    employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
    startDate: dateString.optional().nullable(),
    salaryType: z.enum(SALARY_TYPES).optional(),
    salaryAmount: nonNegativeNumber.optional(),
    assignedGreenhouse: optionalEmployeeGreenhouse,
    responsibilities: z.string().max(4000).optional(),
    notes: z.string().max(2000).optional(),
    userId: objectIdString,
  })
  .partial();

export type EmployeeInput = z.infer<typeof employeeSchema>;
export type EmployeeUpdateInput = z.infer<typeof employeeUpdateSchema>;

export const taskSchema = z.object({
  title: z.string().min(1, "Title is required").max(300),
  description: z.string().max(5000).optional().default(""),
  category: z.enum(TASK_CATEGORIES).optional().default("other"),
  assignedTo: z.string().min(1, "Assignee is required").max(200),
  assignedToId: objectIdString,
  /** One task may be assigned to multiple employees. */
  assignedToIds: z.array(objectIdString.unwrap()).max(50).optional().default([]),
  greenhouse: z.string().min(1, "Greenhouse is required").max(120),
  greenhouseId: objectIdString,
  seasonId: objectIdString,
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  status: z.enum(TASK_STATUSES).default("pending"),
  dueTime: z
    .string()
    .min(1, "Due time is required")
    .refine((value: string) => !Number.isNaN(Date.parse(value)), "Invalid due time"),
  createdBy: z.string().max(200).optional(),
  createdById: objectIdString,
});

export const taskCommentSchema = z.object({
  text: z.string().min(1, "Comment is required").max(2000),
});

export const taskUpdateSchema = taskSchema.partial().extend({
  id: objectIdString,
});

export type TaskInput = z.infer<typeof taskSchema>;
export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;

export const dailyReportSchema = z.object({
  title: z.string().max(300).optional().default(""),
  date: dateString,
  employee: z.string().min(1, "Employee is required").max(200),
  employeeId: objectIdString,
  greenhouse: z.string().max(120).optional(),
  greenhouseId: objectIdString,
  seasonId: objectIdString,
  workDone: z.string().max(10000).optional().default(""),
  problems: z.string().max(10000).optional().default(""),
  productionNotes: z.string().max(10000).optional().default(""),
  notes: z.string().max(10000).optional().default(""),
  photosCount: z.coerce.number().int().min(0).default(0),
  status: z.enum(REPORT_STATUSES).default("submitted"),
  relatedTaskIds: z.array(objectIdString.unwrap()).max(50).optional().default([]),
});

export const dailyReportReviewSchema = z.object({
  status: z.enum(REPORT_STATUSES),
  supervisorComments: z.string().max(10000).optional().default(""),
});

export const dailyReportUpdateSchema = dailyReportSchema.partial().extend({
  id: objectIdString,
  supervisorComments: z.string().max(10000).optional(),
});

export type DailyReportInput = z.infer<typeof dailyReportSchema>;
export type DailyReportUpdateInput = z.infer<typeof dailyReportUpdateSchema>;

export const userCreateSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email().optional(),
  username: z.string().min(2).max(50).optional(),
  phone: z.string().min(3).max(30).optional(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(USER_ROLES),
});

export type UserCreateInput = z.infer<typeof userCreateSchema>;

export const paymentSchema = z.object({
  amount: positiveNumber,
  date: dateString,
  method: z.enum(PAYMENT_METHODS),
  notes: z.string().max(2000).optional().default(""),
  idempotencyKey: z.string().min(6).max(120).optional(),
});

export type PaymentInput = z.infer<typeof paymentSchema>;

export const greenhouseSchema = z.object({
  code: z.string().min(1, "Code is required").max(50),
  name: z.string().min(1, "Name is required").max(200),
  farmName: z.string().max(200).optional().default(""),
  location: z.string().max(300).optional().default(""),
  area: nonNegativeNumber.optional(),
  areaUnit: z.string().max(20).optional().default("m2"),
  status: z.enum(GREENHOUSE_STATUSES).default("active"),
  notes: z.string().max(2000).optional().default(""),
});

export const greenhouseUpdateSchema = greenhouseSchema.partial().extend({
  id: objectIdString,
});

export const seasonSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  startDate: dateString,
  endDate: dateString.optional().nullable(),
  status: z.enum(SEASON_STATUSES).default("active"),
  notes: z.string().max(2000).optional().default(""),
});

export const seasonUpdateSchema = seasonSchema.partial().extend({
  id: objectIdString,
});

export const cropCycleSchema = z.object({
  greenhouseId: objectIdString,
  seasonId: objectIdString,
  crop: z.string().min(1, "Crop is required").max(120),
  variety: z.string().max(120).optional().default(""),
  plantingDate: dateString.optional().nullable(),
  harvestStart: dateString.optional().nullable(),
  harvestEnd: dateString.optional().nullable(),
  status: z.enum(CROP_CYCLE_STATUSES).default("planned"),
  notes: z.string().max(2000).optional().default(""),
});

export const cropCycleUpdateSchema = cropCycleSchema.partial().extend({
  id: objectIdString,
});

export const productSchema = z.object({
  name: z.string().min(1, "Name is required").max(120),
  isActive: z.boolean().default(true),
});

export const unitSchema = z.object({
  name: z.string().min(1, "Name is required").max(40),
  isActive: z.boolean().default(true),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export const paymentKindEnum = z.enum(PAYMENT_KINDS);

export const expenseCategorySchema = z.object({
  nameAr: z.string().min(1, "Arabic name is required").max(120),
  nameEn: z.string().min(1, "English name is required").max(120),
  description: z.string().max(1000).optional().default(""),
  code: z.string().max(50).optional().default(""),
  parentId: objectIdString,
  isActive: z.boolean().optional().default(true),
  order: z.coerce.number().int().min(0).optional().default(0),
});

export const expenseCategoryUpdateSchema = expenseCategorySchema
  .partial()
  .extend({ id: objectIdString });

export const debtCategorySchema = z.object({
  nameAr: z.string().min(1, "Arabic name is required").max(120),
  nameEn: z.string().min(1, "English name is required").max(120),
  description: z.string().max(1000).optional().default(""),
  code: z.string().max(50).optional().default(""),
  direction: z.enum(["owed_to_us", "we_owe", "both"]).optional().default("both"),
  parentId: objectIdString,
  isActive: z.boolean().optional().default(true),
  order: z.coerce.number().int().min(0).optional().default(0),
});

export const debtCategoryUpdateSchema = debtCategorySchema
  .partial()
  .extend({ id: objectIdString });

export const conversationCreateSchema = z
  .object({
    type: z.enum(CONVERSATION_TYPES),
    name: z.string().max(150).optional().default(""),
    description: z.string().max(1000).optional().default(""),
    memberUserIds: z.array(objectIdString.unwrap()).max(200).optional().default([]),
    relatedTaskId: objectIdString,
    relatedReportId: objectIdString,
  })
  .refine(
    (data) =>
      data.type !== "private" ||
      data.memberUserIds.length === 1 ||
      data.memberUserIds.length === 0,
    { message: "A direct conversation takes exactly one other participant", path: ["memberUserIds"] }
  )
  .refine((data) => data.type !== "group" || data.name.trim().length > 0, {
    message: "Group name is required",
    path: ["name"],
  })
  .refine((data) => data.type !== "task" || Boolean(data.relatedTaskId), {
    message: "Task discussion requires a task",
    path: ["relatedTaskId"],
  })
  .refine((data) => data.type !== "report" || Boolean(data.relatedReportId), {
    message: "Report discussion requires a report",
    path: ["relatedReportId"],
  });

export const conversationUpdateSchema = z.object({
  name: z.string().max(150).optional(),
  description: z.string().max(1000).optional(),
  isArchived: z.boolean().optional(),
});

export const conversationMembersSchema = z.object({
  memberUserIds: z.array(objectIdString.unwrap()).min(1).max(200),
});

export const messageCreateSchema = z.object({
  body: z.string().max(10000).optional().default(""),
  attachmentIds: z.array(objectIdString.unwrap()).max(10).optional().default([]),
  replyToId: objectIdString,
  clientId: z.string().min(6).max(120).optional(),
});

export const messageUpdateSchema = z.object({
  body: z.string().min(1, "Message body is required").max(10000),
});

export type ExpenseCategoryInput = z.infer<typeof expenseCategorySchema>;
export type DebtCategoryInput = z.infer<typeof debtCategorySchema>;
export type ConversationCreateInput = z.infer<typeof conversationCreateSchema>;
export type MessageCreateInput = z.infer<typeof messageCreateSchema>;

export function formatZodError(error: z.ZodError): string {
  return error.errors.map((issue: z.ZodIssue) => issue.message).join("; ");
}
