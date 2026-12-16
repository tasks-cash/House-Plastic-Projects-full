/** Shared option lists — DB values (snake_case) with display labels for UI/mappers. */

export const USER_ROLES = [
  "owner",
  "admin",
  "manager",
  "worker",
  "accountant",
  "viewer",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  owner: "Owner",
  admin: "Admin",
  manager: "Manager",
  worker: "Worker",
  accountant: "Accountant",
  viewer: "Viewer",
};

export const SALE_STATUSES = ["paid", "partial", "unpaid", "cancelled"] as const;
export type SaleStatus = (typeof SALE_STATUSES)[number];

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  paid: "Paid",
  partial: "Partial",
  unpaid: "Unpaid",
  cancelled: "Cancelled",
};

export const DEBT_DIRECTIONS = ["we_owe", "owed_to_us"] as const;
export type DebtDirection = (typeof DEBT_DIRECTIONS)[number];

export const DEBT_DIRECTION_LABELS: Record<DebtDirection, string> = {
  we_owe: "We Owe",
  owed_to_us: "Owed To Us",
};

export const DEBT_CATEGORIES = ["investment", "private"] as const;
export type DebtCategory = (typeof DEBT_CATEGORIES)[number];

export const DEBT_CATEGORY_LABELS: Record<DebtCategory, string> = {
  investment: "Investment",
  private: "Private",
};

export const DEBT_STATUSES = ["active", "partial", "paid", "overdue", "cancelled"] as const;
export type DebtStatus = (typeof DEBT_STATUSES)[number];

export const DEBT_STATUS_LABELS: Record<DebtStatus, string> = {
  active: "Active",
  partial: "Partially Paid",
  paid: "Paid",
  overdue: "Overdue",
  cancelled: "Cancelled",
};

export const DEBT_SOURCE_TYPES = [
  "land",
  "greenhouse",
  "irrigation",
  "medicine",
  "fertilizer",
  "worker",
  "personal",
  "other",
] as const;
export type DebtSourceType = (typeof DEBT_SOURCE_TYPES)[number];

export const EXPENSE_CATEGORIES = [
  "seeds",
  "medicine",
  "fertilizer",
  "workers",
  "water",
  "electricity",
  "transport",
  "maintenance",
  "fuel",
  "greenhouse",
  "irrigation",
  "plastic",
  "strings",
  "boxes",
  "equipment",
  "other",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  seeds: "Seeds",
  medicine: "Medicine",
  fertilizer: "Fertilizer",
  workers: "Workers",
  water: "Water",
  electricity: "Electricity",
  transport: "Transport",
  maintenance: "Maintenance",
  fuel: "Fuel",
  greenhouse: "Greenhouse",
  irrigation: "Irrigation",
  plastic: "Plastic",
  strings: "Strings",
  boxes: "Boxes",
  equipment: "Equipment",
  other: "Other",
};

/** Categories treated as capitalized / asset-related expenses in reports. */
export const CAPITALIZED_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "greenhouse",
  "irrigation",
  "maintenance",
];

export const PAYMENT_METHODS = ["cash", "bank", "debt", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  bank: "Bank",
  debt: "Debt",
  other: "Other",
};

/** What a payment settles. */
export const PAYMENT_KINDS = ["sale", "debt", "expense", "salary"] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = {
  sale: "Sale Payment",
  debt: "Debt Payment",
  expense: "Expense Payment",
  salary: "Salary Payment",
};

export const EXPENSE_PAYMENT_STATUSES = ["unpaid", "partial", "paid", "cancelled"] as const;
export type ExpensePaymentStatus = (typeof EXPENSE_PAYMENT_STATUSES)[number];

export const EXPENSE_PAYMENT_STATUS_LABELS: Record<ExpensePaymentStatus, string> = {
  unpaid: "Unpaid",
  partial: "Partially Paid",
  paid: "Paid",
  cancelled: "Cancelled",
};

/**
 * Legacy greenhouse codes kept for backward compatibility with existing
 * records. Greenhouse rows live in the Greenhouse collection; business
 * documents keep `greenhouse` as a plain string so incomplete historical
 * records never need invented values.
 */
export const greenhouses = ["GH-A", "GH-B", "GH-C", "All"] as const;

export const DEFAULT_GREENHOUSE_CODES = ["GH-A", "GH-B", "GH-C"] as const;

export const products = ["Tomato", "Tomatoes", "Cucumbers", "Peppers", "Lettuce", "Herbs"] as const;

export const units = ["kg", "quintal"] as const;

export const DEFAULT_UNIT_VALUES = ["kg", "quintal", "ton", "box", "unit"] as const;

export const expenseCategoriesDisplay = EXPENSE_CATEGORIES.map(
  (value) => EXPENSE_CATEGORY_LABELS[value]
);

export const EMPLOYEE_STATUSES = ["active", "inactive"] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export const EMPLOYEE_STATUS_LABELS: Record<EmployeeStatus, string> = {
  active: "Active",
  inactive: "Inactive",
};

export const EMPLOYEE_ROLES = [
  "owner",
  "manager",
  "worker",
  "accountant",
  "viewer",
] as const;

export type EmployeeRole = (typeof EMPLOYEE_ROLES)[number];

export const EMPLOYEE_ROLE_LABELS: Record<EmployeeRole, string> = {
  owner: "Owner",
  manager: "Manager",
  worker: "Worker",
  accountant: "Accountant",
  viewer: "Viewer",
};

export const EMPLOYMENT_TYPES = ["full_time", "part_time", "daily", "temporary"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: "Full Time",
  part_time: "Part Time",
  daily: "Daily",
  temporary: "Temporary",
};

export const SALARY_TYPES = ["daily", "monthly", "fixed"] as const;
export type SalaryType = (typeof SALARY_TYPES)[number];

export const SALARY_TYPE_LABELS: Record<SalaryType, string> = {
  daily: "Daily",
  monthly: "Monthly",
  fixed: "Fixed Amount",
};

export const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const TASK_STATUSES = ["pending", "in_progress", "done", "late", "cancelled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  done: "Completed",
  late: "Overdue",
  cancelled: "Cancelled",
};

export const TASK_CATEGORIES = [
  "irrigation",
  "fertilization",
  "inspection",
  "treatment",
  "harvesting",
  "cleaning",
  "maintenance",
  "equipment",
  "other",
] as const;
export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export const TASK_CATEGORY_LABELS: Record<TaskCategory, string> = {
  irrigation: "Irrigation",
  fertilization: "Fertilization",
  inspection: "Plant Inspection",
  treatment: "Agricultural Treatment",
  harvesting: "Harvesting",
  cleaning: "Cleaning",
  maintenance: "Maintenance",
  equipment: "Equipment Inspection",
  other: "Other",
};

export const REPORT_STATUSES = [
  "draft",
  "submitted",
  "missing",
  "needs_review",
  "changes_requested",
  "approved",
] as const;

export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  missing: "Missing",
  needs_review: "Needs Review",
  changes_requested: "Changes Requested",
  approved: "Approved",
};

export const GREENHOUSE_STATUSES = ["active", "inactive", "maintenance"] as const;
export type GreenhouseStatus = (typeof GREENHOUSE_STATUSES)[number];

export const GREENHOUSE_STATUS_LABELS: Record<GreenhouseStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  maintenance: "Maintenance",
};

export const SEASON_STATUSES = ["planned", "active", "completed", "archived"] as const;
export type SeasonStatus = (typeof SEASON_STATUSES)[number];

export const SEASON_STATUS_LABELS: Record<SeasonStatus, string> = {
  planned: "Planned",
  active: "Active",
  completed: "Completed",
  archived: "Archived",
};

export const CROP_CYCLE_STATUSES = [
  "planned",
  "growing",
  "harvesting",
  "completed",
  "cancelled",
] as const;
export type CropCycleStatus = (typeof CROP_CYCLE_STATUSES)[number];

export const CROP_CYCLE_STATUS_LABELS: Record<CropCycleStatus, string> = {
  planned: "Planned",
  growing: "Growing",
  harvesting: "Harvesting",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const LOGIN_METHODS = ["phone", "email", "username"] as const;
export type LoginMethod = (typeof LOGIN_METHODS)[number];

/** Financial classification of an expense — amount alone never decides this. */
export const EXPENSE_TYPES = [
  "operational",
  "capital",
  "inventory",
  "other",
  "loss",
] as const;
export type ExpenseType = (typeof EXPENSE_TYPES)[number];

export const EXPENSE_TYPE_LABELS: Record<ExpenseType, string> = {
  operational: "Operating Expense",
  capital: "Capital Purchase",
  inventory: "Inventory Purchase",
  other: "Other Business Cost",
  loss: "Recognized Loss",
};

/** Recurring definitions are distinguishable from actually posted expenses. */
export const EXPENSE_FREQUENCIES = ["one_time", "daily", "weekly", "monthly"] as const;
export type ExpenseFrequency = (typeof EXPENSE_FREQUENCIES)[number];

export const EXPENSE_FREQUENCY_LABELS: Record<ExpenseFrequency, string> = {
  one_time: "One-time",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

/** How a shared expense is distributed over greenhouses. */
export const ALLOCATION_METHODS = ["amount", "percent", "equal"] as const;
export type AllocationMethod = (typeof ALLOCATION_METHODS)[number];

export const ALLOCATION_METHOD_LABELS: Record<AllocationMethod, string> = {
  amount: "Fixed Amount",
  percent: "Percentage",
  equal: "Equal Split",
};

export const CONVERSATION_TYPES = [
  "general",
  "private",
  "group",
  "task",
  "report",
] as const;
export type ConversationType = (typeof CONVERSATION_TYPES)[number];

export const CONVERSATION_TYPE_LABELS: Record<ConversationType, string> = {
  general: "General Work Chat",
  private: "Direct Message",
  group: "Group",
  task: "Task Discussion",
  report: "Report Discussion",
};

export const CONVERSATION_MEMBER_ROLES = ["admin", "member"] as const;
export type ConversationMemberRole = (typeof CONVERSATION_MEMBER_ROLES)[number];

export const NOTIFICATION_TYPES = [
  "new_message",
  "task_assigned",
  "task_message",
  "task_updated",
  "report_comment",
  "report_correction",
  "report_review",
  "general",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  new_message: "New Message",
  task_assigned: "Task Assignment",
  task_message: "Task Discussion",
  task_updated: "Task Updated",
  report_comment: "Report Discussion",
  report_correction: "Report Needs Correction",
  report_review: "Report Review",
  general: "Notification",
};

export const ATTACHMENT_SCOPES = ["chat", "receipt", "task", "report"] as const;
export type AttachmentScope = (typeof ATTACHMENT_SCOPES)[number];

export const ATTACHMENT_KINDS = ["image", "file"] as const;
export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];
