import {
  CAPITALIZED_EXPENSE_CATEGORIES,
  CROP_CYCLE_STATUS_LABELS,
  DEBT_CATEGORY_LABELS,
  DEBT_DIRECTION_LABELS,
  DEBT_STATUS_LABELS,
  EMPLOYEE_ROLE_LABELS,
  EMPLOYEE_STATUS_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_FREQUENCY_LABELS,
  EXPENSE_PAYMENT_STATUS_LABELS,
  EXPENSE_TYPE_LABELS,
  GREENHOUSE_STATUS_LABELS,
  NOTIFICATION_TYPE_LABELS,
  PAYMENT_KIND_LABELS,
  PAYMENT_METHOD_LABELS,
  REPORT_STATUS_LABELS,
  SALARY_TYPE_LABELS,
  SALE_STATUS_LABELS,
  SEASON_STATUS_LABELS,
  TASK_CATEGORY_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type CropCycleStatus,
  type ExpenseFrequency,
  type ExpenseType,
  type NotificationType,
  type DebtCategory,
  type DebtDirection,
  type EmployeeRole,
  type EmployeeStatus,
  type EmploymentType,
  type ExpenseCategory,
  type ExpensePaymentStatus,
  type GreenhouseStatus,
  type PaymentKind,
  type PaymentMethod,
  type ReportStatus,
  type DebtStatus,
  type SalaryType,
  type SaleStatus,
  type SeasonStatus,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
  type UserRole,
  USER_ROLE_LABELS,
} from "@/lib/constants";
import { roundMoney } from "@/lib/money";
import type { Types } from "mongoose";

type DocWithId = {
  _id: Types.ObjectId | string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

function toId(doc: DocWithId): string {
  return typeof doc._id === "string" ? doc._id : doc._id.toString();
}

function toIsoDate(value: Date | string | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString().slice(0, 10);
}

function toIsoDateTime(value: Date | string | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString();
}

export interface MappedSaleMediaProof {
  url: string;
  type: "image" | "video";
  filename: string;
  uploadedAt: string;
}

export interface MappedSale {
  id: string;
  date: string;
  client: string;
  product: string;
  greenhouse: string;
  greenhouseId: string;
  seasonId: string;
  cropCycleId: string;
  weight: number;
  unit: string;
  price: number;
  discount: number;
  subtotal: number;
  total: number;
  paid: number;
  remaining: number;
  status: SaleStatus;
  statusLabel: string;
  notes: string;
  mediaProof: MappedSaleMediaProof[];
  cancelledAt?: string;
  cancelReason?: string;
  createdAt?: string;
  updatedAt?: string;
}

export function mapSale(doc: {
  _id: Types.ObjectId | string;
  date: Date | string;
  client: string;
  product: string;
  greenhouse?: string;
  greenhouseId?: Types.ObjectId | string;
  seasonId?: Types.ObjectId | string;
  cropCycleId?: Types.ObjectId | string;
  weight: number;
  unit: string;
  pricePerUnit: number;
  discount?: number;
  total: number;
  paid: number;
  remaining: number;
  status: SaleStatus;
  notes?: string;
  mediaProof?: {
    url: string;
    type: "image" | "video";
    filename: string;
    uploadedAt?: Date | string;
  }[];
  cancelledAt?: Date;
  cancelReason?: string;
  createdAt?: Date;
  updatedAt?: Date;
}): MappedSale {
  const discount = doc.discount ?? 0;
  return {
    id: toId(doc),
    date: toIsoDate(doc.date),
    client: doc.client ?? "",
    product: doc.product,
    greenhouse: doc.greenhouse ?? "",
    greenhouseId: doc.greenhouseId ? String(doc.greenhouseId) : "",
    seasonId: doc.seasonId ? String(doc.seasonId) : "",
    cropCycleId: doc.cropCycleId ? String(doc.cropCycleId) : "",
    weight: doc.weight,
    unit: doc.unit,
    price: doc.pricePerUnit,
    discount,
    subtotal: roundMoney(doc.weight * doc.pricePerUnit),
    total: doc.total,
    paid: doc.paid,
    remaining: doc.remaining,
    status: doc.status,
    statusLabel: SALE_STATUS_LABELS[doc.status] ?? doc.status,
    notes: doc.notes ?? "",
    mediaProof: (doc.mediaProof ?? []).map((m) => ({
      url: m.url,
      type: m.type,
      filename: m.filename,
      uploadedAt:
        m.uploadedAt instanceof Date
          ? m.uploadedAt.toISOString()
          : m.uploadedAt
            ? String(m.uploadedAt)
            : new Date().toISOString(),
    })),
    cancelledAt: doc.cancelledAt ? toIsoDateTime(doc.cancelledAt) : undefined,
    cancelReason: doc.cancelReason ?? "",
    createdAt: doc.createdAt?.toISOString(),
    updatedAt: doc.updatedAt?.toISOString(),
  };
}

export interface MappedDebt {
  id: string;
  date: string;
  person: string;
  contact: string;
  category: string;
  categoryLabel: string;
  categoryNameAr: string;
  categoryNameEn: string;
  categoryId: string;
  direction: DebtDirection;
  directionLabel: string;
  source: string;
  amount: number;
  paid: number;
  remaining: number;
  dueDate: string;
  status: DebtStatus;
  statusLabel: string;
  notes: string;
  relatedSaleId: string;
  relatedExpenseId: string;
  seasonId: string;
  cancelledAt?: string;
  cancelReason?: string;
}

export function mapDebt(doc: {
  _id: Types.ObjectId | string;
  date: Date | string;
  person: string;
  contact?: string;
  category?: string;
  categoryId?: Types.ObjectId | string;
  direction: DebtDirection;
  source: string;
  amount: number;
  paid: number;
  remaining: number;
  dueDate?: Date | string;
  status: DebtStatus;
  notes?: string;
  relatedSaleId?: Types.ObjectId | string;
  relatedExpenseId?: Types.ObjectId | string;
  seasonId?: Types.ObjectId | string;
  cancelledAt?: Date;
  cancelReason?: string;
}): MappedDebt {
  // Derive "overdue" at read time so historical records stay accurate.
  let status = doc.status;
  if (status === "active" && doc.dueDate && doc.remaining > 0) {
    const due = doc.dueDate instanceof Date ? doc.dueDate : new Date(doc.dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (due < today) status = "overdue";
  }
  return {
    id: toId(doc),
    date: toIsoDate(doc.date),
    person: doc.person,
    contact: doc.contact ?? "",
    category: doc.category ?? "other",
    categoryLabel: DEBT_CATEGORY_LABELS[doc.category as DebtCategory] ?? doc.category ?? "other",
    categoryNameAr: "",
    categoryNameEn: "",
    categoryId: doc.categoryId ? String(doc.categoryId) : "",
    direction: doc.direction,
    directionLabel: DEBT_DIRECTION_LABELS[doc.direction] ?? doc.direction,
    source: doc.source,
    amount: doc.amount,
    paid: doc.paid,
    remaining: doc.remaining,
    dueDate: doc.dueDate ? toIsoDate(doc.dueDate) : "",
    status,
    statusLabel: DEBT_STATUS_LABELS[status] ?? status,
    notes: doc.notes ?? "",
    relatedSaleId: doc.relatedSaleId ? String(doc.relatedSaleId) : "",
    relatedExpenseId: doc.relatedExpenseId ? String(doc.relatedExpenseId) : "",
    seasonId: doc.seasonId ? String(doc.seasonId) : "",
    cancelledAt: doc.cancelledAt ? toIsoDateTime(doc.cancelledAt) : undefined,
    cancelReason: doc.cancelReason ?? "",
  };
}

export interface MappedExpense {
  id: string;
  date: string;
  category: string;
  categoryLabel: string;
  /** Bilingual names of the configured category (may be empty for legacy rows). */
  categoryNameAr: string;
  categoryNameEn: string;
  categoryId: string;
  expenseType: ExpenseType;
  expenseTypeLabel: string;
  frequency: ExpenseFrequency;
  frequencyLabel: string;
  isCapitalized: boolean;
  title: string;
  supplier: string;
  amount: number;
  paid: number;
  remaining: number;
  payment: PaymentMethod;
  paymentLabel: string;
  status: ExpensePaymentStatus;
  statusLabel: string;
  greenhouse: string;
  greenhouseId: string;
  seasonId: string;
  cropCycleId: string;
  employeeId: string;
  responsibleEmployeeId: string;
  approvedById: string;
  receiptAttachmentId: string;
  allocations: {
    greenhouse: string;
    greenhouseId: string;
    method: string;
    amount: number;
    percent?: number;
  }[];
  notes: string;
  cancelledAt?: string;
  cancelReason?: string;
}

export function mapExpense(doc: {
  _id: Types.ObjectId | string;
  date: Date | string;
  category?: string;
  categoryId?: Types.ObjectId | string;
  expenseType?: ExpenseType;
  frequency?: ExpenseFrequency;
  title: string;
  supplier?: string;
  amount: number;
  paid?: number;
  remaining?: number;
  payment: PaymentMethod;
  status?: ExpensePaymentStatus;
  greenhouse?: string;
  greenhouseId?: Types.ObjectId | string;
  seasonId?: Types.ObjectId | string;
  cropCycleId?: Types.ObjectId | string;
  employeeId?: Types.ObjectId | string;
  responsibleEmployeeId?: Types.ObjectId | string;
  approvedById?: Types.ObjectId | string;
  receiptAttachmentId?: Types.ObjectId | string;
  allocations?: {
    greenhouse?: string;
    greenhouseId?: Types.ObjectId | string;
    method?: string;
    amount?: number;
    percent?: number;
  }[];
  notes?: string;
  cancelledAt?: Date;
  cancelReason?: string;
}): MappedExpense {
  const payment = doc.payment;
  // Legacy documents (before payment tracking) were settled at entry unless
  // they were recorded as debt.
  const paid = doc.paid ?? (payment === "debt" ? 0 : doc.amount);
  const remaining = doc.remaining ?? (payment === "debt" ? doc.amount : 0);
  const status: ExpensePaymentStatus =
    doc.status ?? (payment === "debt" ? "unpaid" : "paid");
  const expenseType: ExpenseType = doc.expenseType ?? "operational";
  const frequency: ExpenseFrequency = doc.frequency ?? "one_time";
  return {
    id: toId(doc),
    date: toIsoDate(doc.date),
    category: doc.category ?? "other",
    categoryLabel: EXPENSE_CATEGORY_LABELS[doc.category as ExpenseCategory] ?? doc.category ?? "other",
    categoryNameAr: "",
    categoryNameEn: "",
    categoryId: doc.categoryId ? String(doc.categoryId) : "",
    expenseType,
    expenseTypeLabel: EXPENSE_TYPE_LABELS[expenseType] ?? expenseType,
    frequency,
    frequencyLabel: EXPENSE_FREQUENCY_LABELS[frequency] ?? frequency,
    isCapitalized:
      expenseType === "capital" ||
      (!doc.expenseType &&
        CAPITALIZED_EXPENSE_CATEGORIES.includes(doc.category as ExpenseCategory)),
    title: doc.title,
    supplier: doc.supplier ?? "",
    amount: doc.amount,
    paid,
    remaining,
    payment,
    paymentLabel: PAYMENT_METHOD_LABELS[doc.payment],
    status,
    statusLabel: EXPENSE_PAYMENT_STATUS_LABELS[status] ?? status,
    greenhouse: doc.greenhouse ?? "",
    greenhouseId: doc.greenhouseId ? String(doc.greenhouseId) : "",
    seasonId: doc.seasonId ? String(doc.seasonId) : "",
    cropCycleId: doc.cropCycleId ? String(doc.cropCycleId) : "",
    employeeId: doc.employeeId ? String(doc.employeeId) : "",
    responsibleEmployeeId: doc.responsibleEmployeeId
      ? String(doc.responsibleEmployeeId)
      : "",
    approvedById: doc.approvedById ? String(doc.approvedById) : "",
    receiptAttachmentId: doc.receiptAttachmentId ? String(doc.receiptAttachmentId) : "",
    allocations: (doc.allocations ?? []).map((a) => ({
      greenhouse: a.greenhouse ?? "",
      greenhouseId: a.greenhouseId ? String(a.greenhouseId) : "",
      method: a.method ?? "amount",
      amount: a.amount ?? 0,
      percent: a.percent,
    })),
    notes: doc.notes ?? "",
    cancelledAt: doc.cancelledAt ? toIsoDateTime(doc.cancelledAt) : undefined,
    cancelReason: doc.cancelReason ?? "",
  };
}

export interface MappedEmployee {
  id: string;
  name: string;
  email: string;
  username: string;
  phone: string;
  jobTitle: string;
  role: EmployeeRole;
  roleLabel: string;
  status: EmployeeStatus;
  statusLabel: string;
  employmentType: EmploymentType;
  employmentTypeLabel: string;
  startDate: string;
  salaryType: SalaryType;
  salaryTypeLabel: string;
  salaryAmount: number;
  assignedGreenhouse: string;
  responsibilities: string;
  notes: string;
  /** Linked application account (User id) — empty when no login exists. */
  userId: string;
  dailyTasksCount?: number;
  lastActivity?: string;
}

export function mapEmployee(
  doc: {
    _id: Types.ObjectId | string;
    name: string;
    email?: string;
    username?: string;
    phone?: string;
    jobTitle?: string;
    role: EmployeeRole;
    status: EmployeeStatus;
    employmentType?: EmploymentType;
    startDate?: Date | string;
    salaryType?: SalaryType;
    salaryAmount?: number;
    assignedGreenhouse?: string;
    responsibilities?: string;
    notes?: string;
    userId?: Types.ObjectId | string;
    updatedAt?: Date;
  },
  extras?: { dailyTasksCount?: number }
): MappedEmployee {
  const employmentType = doc.employmentType ?? "full_time";
  const salaryType = doc.salaryType ?? "monthly";
  return {
    id: toId(doc),
    name: doc.name,
    email: doc.email ?? "",
    username: doc.username ?? "",
    phone: doc.phone ?? "",
    jobTitle: doc.jobTitle ?? "",
    role: doc.role,
    roleLabel: EMPLOYEE_ROLE_LABELS[doc.role] ?? doc.role,
    status: doc.status,
    statusLabel: EMPLOYEE_STATUS_LABELS[doc.status] ?? doc.status,
    employmentType,
    employmentTypeLabel: EMPLOYMENT_TYPE_LABELS[employmentType] ?? employmentType,
    startDate: doc.startDate ? toIsoDate(doc.startDate) : "",
    salaryType,
    salaryTypeLabel: SALARY_TYPE_LABELS[salaryType] ?? salaryType,
    salaryAmount: doc.salaryAmount ?? 0,
    assignedGreenhouse: doc.assignedGreenhouse ?? "",
    responsibilities: doc.responsibilities ?? "",
    notes: doc.notes ?? "",
    userId: doc.userId ? String(doc.userId) : "",
    dailyTasksCount: extras?.dailyTasksCount ?? 0,
    lastActivity: doc.updatedAt ? toIsoDateTime(doc.updatedAt) : undefined,
  };
}

export interface MappedTask {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  categoryLabel: string;
  assignedTo: string;
  assignedToId: string;
  assignedToIds: string[];
  greenhouse: string;
  seasonId: string;
  priority: TaskPriority;
  priorityLabel: string;
  status: TaskStatus;
  statusLabel: string;
  isOverdue: boolean;
  dueTime: string;
  completedAt?: string;
  comments: { by: string; text: string; at: string }[];
  createdBy: string;
}

export function mapTask(doc: {
  _id: Types.ObjectId | string;
  title: string;
  description?: string;
  category?: TaskCategory;
  assignedTo: string;
  assignedToId?: Types.ObjectId | string;
  assignedToIds?: (Types.ObjectId | string)[];
  greenhouse: string;
  seasonId?: Types.ObjectId | string;
  priority: TaskPriority;
  status: TaskStatus;
  dueTime: Date | string;
  completedAt?: Date | string;
  comments?: { by: string; text: string; at: Date | string }[];
  createdBy?: string;
}): MappedTask {
  const category = doc.category ?? "other";
  const isOverdue =
    (doc.status === "pending" || doc.status === "in_progress") &&
    new Date(doc.dueTime).getTime() < Date.now();
  return {
    id: toId(doc),
    title: doc.title,
    description: doc.description ?? "",
    category,
    categoryLabel: TASK_CATEGORY_LABELS[category] ?? category,
    assignedTo: doc.assignedTo,
    assignedToId: doc.assignedToId ? String(doc.assignedToId) : "",
    assignedToIds: (doc.assignedToIds ?? []).map((id) => String(id)),
    greenhouse: doc.greenhouse,
    seasonId: doc.seasonId ? String(doc.seasonId) : "",
    priority: doc.priority,
    priorityLabel: TASK_PRIORITY_LABELS[doc.priority] ?? doc.priority,
    status: doc.status,
    statusLabel: TASK_STATUS_LABELS[doc.status] ?? doc.status,
    isOverdue,
    dueTime: toIsoDateTime(doc.dueTime),
    completedAt: doc.completedAt ? toIsoDateTime(doc.completedAt) : undefined,
    comments: (doc.comments ?? []).map((c) => ({
      by: c.by,
      text: c.text,
      at: toIsoDateTime(c.at),
    })),
    createdBy: doc.createdBy ?? "",
  };
}

export interface MappedDailyReport {
  id: string;
  title: string;
  date: string;
  employee: string;
  employeeId: string;
  greenhouse: string;
  seasonId: string;
  workDone: string;
  problems: string;
  productionNotes: string;
  notes: string;
  photosCount: number;
  status: ReportStatus;
  statusLabel: string;
  relatedTaskIds: string[];
  submittedAt?: string;
  reviewedAt?: string;
  supervisorComments: string;
}

export function mapDailyReport(doc: {
  _id: Types.ObjectId | string;
  title?: string;
  date: Date | string;
  employee: string;
  employeeId?: Types.ObjectId | string;
  greenhouse?: string;
  seasonId?: Types.ObjectId | string;
  workDone?: string;
  problems?: string;
  productionNotes?: string;
  notes?: string;
  photosCount: number;
  status: ReportStatus;
  relatedTaskIds?: (Types.ObjectId | string)[];
  submittedAt?: Date | string;
  reviewedAt?: Date | string;
  supervisorComments?: string;
}): MappedDailyReport {
  return {
    id: toId(doc),
    title: doc.title ?? "",
    date: toIsoDate(doc.date),
    employee: doc.employee,
    employeeId: doc.employeeId ? String(doc.employeeId) : "",
    greenhouse: doc.greenhouse ?? "",
    seasonId: doc.seasonId ? String(doc.seasonId) : "",
    workDone: doc.workDone ?? "",
    problems: doc.problems ?? "",
    productionNotes: doc.productionNotes ?? "",
    notes: doc.notes ?? "",
    photosCount: doc.photosCount,
    status: doc.status,
    statusLabel: REPORT_STATUS_LABELS[doc.status] ?? doc.status,
    relatedTaskIds: (doc.relatedTaskIds ?? []).map((id) => String(id)),
    submittedAt: doc.submittedAt ? toIsoDateTime(doc.submittedAt) : undefined,
    reviewedAt: doc.reviewedAt ? toIsoDateTime(doc.reviewedAt) : undefined,
    supervisorComments: doc.supervisorComments ?? "",
  };
}

export interface MappedUser {
  id: string;
  name: string;
  email?: string;
  username?: string;
  phone?: string;
  role: UserRole;
  roleLabel: string;
  isActive: boolean;
}

export function mapUser(doc: {
  _id: Types.ObjectId | string;
  name: string;
  email?: string;
  username?: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
}): MappedUser {
  return {
    id: toId(doc),
    name: doc.name,
    email: doc.email,
    username: doc.username,
    phone: doc.phone,
    role: doc.role,
    roleLabel: USER_ROLE_LABELS[doc.role],
    isActive: doc.isActive,
  };
}

export interface MappedPayment {
  id: string;
  kind: PaymentKind;
  kindLabel: string;
  targetModel: string;
  targetId: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  methodLabel: string;
  notes: string;
  createdByName: string;
  createdAt?: string;
}

export function mapPayment(doc: {
  _id: Types.ObjectId | string;
  kind: PaymentKind;
  targetModel: string;
  target: Types.ObjectId | string;
  amount: number;
  date: Date | string;
  method: PaymentMethod;
  notes?: string;
  createdByName?: string;
  createdAt?: Date;
}): MappedPayment {
  return {
    id: toId(doc),
    kind: doc.kind,
    kindLabel: PAYMENT_KIND_LABELS[doc.kind] ?? doc.kind,
    targetModel: doc.targetModel,
    targetId: String(doc.target),
    amount: doc.amount,
    date: toIsoDate(doc.date),
    method: doc.method,
    methodLabel: PAYMENT_METHOD_LABELS[doc.method] ?? doc.method,
    notes: doc.notes ?? "",
    createdByName: doc.createdByName ?? "",
    createdAt: doc.createdAt?.toISOString(),
  };
}

export interface MappedGreenhouse {
  id: string;
  code: string;
  name: string;
  farmName: string;
  location: string;
  area: number;
  areaUnit: string;
  status: GreenhouseStatus;
  statusLabel: string;
  notes: string;
}

export function mapGreenhouse(doc: {
  _id: Types.ObjectId | string;
  code: string;
  name: string;
  farmName?: string;
  location?: string;
  area?: number;
  areaUnit?: string;
  status: GreenhouseStatus;
  notes?: string;
}): MappedGreenhouse {
  return {
    id: toId(doc),
    code: doc.code,
    name: doc.name,
    farmName: doc.farmName ?? "",
    location: doc.location ?? "",
    area: doc.area ?? 0,
    areaUnit: doc.areaUnit ?? "m2",
    status: doc.status,
    statusLabel: GREENHOUSE_STATUS_LABELS[doc.status] ?? doc.status,
    notes: doc.notes ?? "",
  };
}

export interface MappedSeason {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: SeasonStatus;
  statusLabel: string;
  notes: string;
}

export function mapSeason(doc: {
  _id: Types.ObjectId | string;
  name: string;
  startDate: Date | string;
  endDate?: Date | string;
  status: SeasonStatus;
  notes?: string;
}): MappedSeason {
  return {
    id: toId(doc),
    name: doc.name,
    startDate: toIsoDate(doc.startDate),
    endDate: doc.endDate ? toIsoDate(doc.endDate) : "",
    status: doc.status,
    statusLabel: SEASON_STATUS_LABELS[doc.status] ?? doc.status,
    notes: doc.notes ?? "",
  };
}

export interface MappedCropCycle {
  id: string;
  greenhouseId: string;
  seasonId: string;
  crop: string;
  variety: string;
  plantingDate: string;
  harvestStart: string;
  harvestEnd: string;
  status: CropCycleStatus;
  statusLabel: string;
  notes: string;
}

export function mapCropCycle(doc: {
  _id: Types.ObjectId | string;
  greenhouseId?: Types.ObjectId | string;
  seasonId?: Types.ObjectId | string;
  crop: string;
  variety?: string;
  plantingDate?: Date | string;
  harvestStart?: Date | string;
  harvestEnd?: Date | string;
  status: CropCycleStatus;
  notes?: string;
}): MappedCropCycle {
  return {
    id: toId(doc),
    greenhouseId: doc.greenhouseId ? String(doc.greenhouseId) : "",
    seasonId: doc.seasonId ? String(doc.seasonId) : "",
    crop: doc.crop,
    variety: doc.variety ?? "",
    plantingDate: doc.plantingDate ? toIsoDate(doc.plantingDate) : "",
    harvestStart: doc.harvestStart ? toIsoDate(doc.harvestStart) : "",
    harvestEnd: doc.harvestEnd ? toIsoDate(doc.harvestEnd) : "",
    status: doc.status,
    statusLabel: CROP_CYCLE_STATUS_LABELS[doc.status] ?? doc.status,
    notes: doc.notes ?? "",
  };
}

export interface MappedProduct {
  id: string;
  name: string;
  isActive: boolean;
}

export function mapProduct(doc: {
  _id: Types.ObjectId | string;
  name: string;
  isActive: boolean;
}): MappedProduct {
  return { id: toId(doc), name: doc.name, isActive: doc.isActive };
}

export interface MappedUnit {
  id: string;
  name: string;
  isActive: boolean;
}

export function mapUnit(doc: {
  _id: Types.ObjectId | string;
  name: string;
  isActive: boolean;
}): MappedUnit {
  return { id: toId(doc), name: doc.name, isActive: doc.isActive };
}

export interface MappedExpenseCategory {
  id: string;
  nameAr: string;
  nameEn: string;
  description: string;
  code: string;
  parentId: string;
  isActive: boolean;
  order: number;
  legacyKey: string;
  usageCount: number;
  createdAt: string;
}

export function mapExpenseCategory(
  doc: {
    _id: Types.ObjectId | string;
    nameAr: string;
    nameEn: string;
    description?: string;
    code?: string;
    parentId?: Types.ObjectId | string;
    isActive: boolean;
    order?: number;
    legacyKey?: string;
    createdAt?: Date | string;
  },
  usageCount = 0
): MappedExpenseCategory {
  return {
    id: toId(doc),
    nameAr: doc.nameAr,
    nameEn: doc.nameEn,
    description: doc.description ?? "",
    code: doc.code ?? "",
    parentId: doc.parentId ? String(doc.parentId) : "",
    isActive: doc.isActive,
    order: doc.order ?? 0,
    legacyKey: doc.legacyKey ?? "",
    usageCount,
    createdAt: doc.createdAt ? toIsoDateTime(doc.createdAt) : "",
  };
}

export interface MappedDebtCategory {
  id: string;
  nameAr: string;
  nameEn: string;
  description: string;
  code: string;
  direction: string;
  parentId: string;
  isActive: boolean;
  order: number;
  legacyKey: string;
  usageCount: number;
  createdAt: string;
}

export function mapDebtCategory(
  doc: {
    _id: Types.ObjectId | string;
    nameAr: string;
    nameEn: string;
    description?: string;
    code?: string;
    direction?: string;
    parentId?: Types.ObjectId | string;
    isActive: boolean;
    order?: number;
    legacyKey?: string;
    createdAt?: Date | string;
  },
  usageCount = 0
): MappedDebtCategory {
  return {
    id: toId(doc),
    nameAr: doc.nameAr,
    nameEn: doc.nameEn,
    description: doc.description ?? "",
    code: doc.code ?? "",
    direction: doc.direction ?? "both",
    parentId: doc.parentId ? String(doc.parentId) : "",
    isActive: doc.isActive,
    order: doc.order ?? 0,
    legacyKey: doc.legacyKey ?? "",
    usageCount,
    createdAt: doc.createdAt ? toIsoDateTime(doc.createdAt) : "",
  };
}

export interface MappedMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  body: string;
  attachments: {
    attachmentId: string;
    filename: string;
    mimeType: string;
    size: number;
    kind: string;
  }[];
  replyToId: string;
  editedAt?: string;
  deletedAt?: string;
  createdAt: string;
}

export function mapMessage(doc: {
  _id: Types.ObjectId | string;
  conversationId: Types.ObjectId | string;
  senderId: Types.ObjectId | string;
  senderName?: string;
  body?: string;
  attachments?: {
    attachmentId: Types.ObjectId | string;
    filename: string;
    mimeType?: string;
    size?: number;
    kind?: string;
  }[];
  replyToId?: Types.ObjectId | string;
  editedAt?: Date;
  deletedAt?: Date;
  createdAt: Date | string;
}): MappedMessage {
  return {
    id: toId(doc),
    conversationId: String(doc.conversationId),
    senderId: String(doc.senderId),
    senderName: doc.senderName ?? "",
    body: doc.deletedAt ? "" : doc.body ?? "",
    attachments: (doc.attachments ?? []).map((a) => ({
      attachmentId: String(a.attachmentId),
      filename: a.filename,
      mimeType: a.mimeType ?? "",
      size: a.size ?? 0,
      kind: a.kind ?? "file",
    })),
    replyToId: doc.replyToId ? String(doc.replyToId) : "",
    editedAt: doc.editedAt ? toIsoDateTime(doc.editedAt) : undefined,
    deletedAt: doc.deletedAt ? toIsoDateTime(doc.deletedAt) : undefined,
    createdAt: toIsoDateTime(doc.createdAt),
  };
}

export interface MappedNotification {
  id: string;
  type: NotificationType;
  typeLabel: string;
  title: string;
  body: string;
  conversationId: string;
  taskId: string;
  reportId: string;
  messageId: string;
  isRead: boolean;
  createdAt: string;
}

export function mapNotification(doc: {
  _id: Types.ObjectId | string;
  type: NotificationType;
  title: string;
  body?: string;
  conversationId?: Types.ObjectId | string;
  taskId?: Types.ObjectId | string;
  reportId?: Types.ObjectId | string;
  messageId?: Types.ObjectId | string;
  isRead: boolean;
  createdAt: Date | string;
}): MappedNotification {
  return {
    id: toId(doc),
    type: doc.type,
    typeLabel: NOTIFICATION_TYPE_LABELS[doc.type] ?? doc.type,
    title: doc.title,
    body: doc.body ?? "",
    conversationId: doc.conversationId ? String(doc.conversationId) : "",
    taskId: doc.taskId ? String(doc.taskId) : "",
    reportId: doc.reportId ? String(doc.reportId) : "",
    messageId: doc.messageId ? String(doc.messageId) : "",
    isRead: doc.isRead,
    createdAt: toIsoDateTime(doc.createdAt),
  };
}
