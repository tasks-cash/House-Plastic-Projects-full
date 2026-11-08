import { normalizeHeader, parseCsv } from "@/lib/csv";
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
} from "@/lib/constants";

export type ImportEntity = "sales" | "expenses" | "debts" | "employees" | "greenhouses";

export interface ParsedImportRow {
  rowNumber: number;
  data: Record<string, string>;
  errors: string[];
  possibleDuplicate: boolean;
}

export interface ParsedImport {
  entity: ImportEntity;
  headers: string[];
  rows: ParsedImportRow[];
  summary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
  };
}

const REQUIRED_DATE = (value: string): string | null =>
  value && !Number.isNaN(Date.parse(value)) ? null : "Invalid or missing date";

function required(label: string) {
  return (value: string): string | null =>
    value.trim() ? null : `${label} is required`;
}

function positiveNumber(label: string) {
  return (value: string): string | null => {
    const n = Number(String(value).replace(",", "."));
    return Number.isFinite(n) && n > 0 ? null : `${label} must be a positive number`;
  };
}

function nonNegativeNumber(label: string) {
  return (value: string): string | null => {
    const n = Number(String(value).replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? null : `${label} must be a non-negative number`;
  };
}

function optionalDate(value: string): string | null {
  if (!value.trim()) return null;
  return Number.isNaN(Date.parse(value)) ? "Invalid date" : null;
}

export interface ColumnSpec {
  name: string;
  aliases: string[];
  required: boolean;
  validate?: (value: string) => string | null;
}

export interface EntitySpec {
  columns: ColumnSpec[];
  fingerprint: (data: Record<string, string>) => string;
}

export const IMPORT_SPECS: Record<ImportEntity, EntitySpec> = {
  sales: {
    columns: [
      { name: "date", aliases: ["date", "saledate"], required: true, validate: REQUIRED_DATE },
      { name: "client", aliases: ["client", "customer"], required: true, validate: required("Client") },
      { name: "product", aliases: ["product", "crop"], required: true, validate: required("Product") },
      { name: "weight", aliases: ["weight", "quantity", "qty"], required: true, validate: positiveNumber("Weight") },
      { name: "unit", aliases: ["unit"], required: true, validate: required("Unit") },
      { name: "pricePerUnit", aliases: ["priceperunit", "price", "unitprice"], required: true, validate: nonNegativeNumber("Price") },
      { name: "discount", aliases: ["discount"], required: false, validate: nonNegativeNumber("Discount") },
      { name: "paid", aliases: ["paid", "payment"], required: false, validate: nonNegativeNumber("Paid") },
      { name: "greenhouse", aliases: ["greenhouse"], required: false },
      { name: "notes", aliases: ["notes", "note"], required: false },
    ],
    fingerprint: (d) =>
      `sale|${d.date}|${d.client}|${d.product}|${d.weight}|${d.pricePerUnit}`,
  },
  expenses: {
    columns: [
      { name: "date", aliases: ["date"], required: true, validate: REQUIRED_DATE },
      { name: "title", aliases: ["title", "description"], required: true, validate: required("Title") },
      {
        name: "category",
        aliases: ["category"],
        required: true,
        validate: (v) =>
          (EXPENSE_CATEGORIES as readonly string[]).includes(v.trim().toLowerCase())
            ? null
            : `Unknown category "${v}"`,
      },
      { name: "amount", aliases: ["amount", "total"], required: true, validate: positiveNumber("Amount") },
      { name: "supplier", aliases: ["supplier", "payee"], required: false },
      {
        name: "payment",
        aliases: ["payment", "paymentmethod"],
        required: true,
        validate: (v) =>
          (PAYMENT_METHODS as readonly string[]).includes(v.trim().toLowerCase())
            ? null
            : `Unknown payment method "${v}"`,
      },
      { name: "greenhouse", aliases: ["greenhouse"], required: false },
      { name: "notes", aliases: ["notes"], required: false },
    ],
    fingerprint: (d) => `expense|${d.date}|${d.title}|${d.amount}|${d.supplier}`,
  },
  debts: {
    columns: [
      { name: "date", aliases: ["date"], required: true, validate: REQUIRED_DATE },
      { name: "person", aliases: ["person", "client", "supplier"], required: true, validate: required("Person") },
      {
        name: "direction",
        aliases: ["direction", "type"],
        required: true,
        validate: (v) =>
          ["we_owe", "owed_to_us"].includes(v.trim().toLowerCase())
            ? null
            : 'Direction must be "we_owe" or "owed_to_us"',
      },
      { name: "source", aliases: ["source", "reason"], required: true, validate: required("Source") },
      { name: "amount", aliases: ["amount", "total"], required: true, validate: positiveNumber("Amount") },
      { name: "paid", aliases: ["paid"], required: false, validate: nonNegativeNumber("Paid") },
      { name: "dueDate", aliases: ["duedate", "due"], required: false, validate: optionalDate },
      { name: "category", aliases: ["category"], required: false },
      { name: "notes", aliases: ["notes"], required: false },
    ],
    fingerprint: (d) => `debt|${d.date}|${d.person}|${d.source}|${d.amount}`,
  },
  employees: {
    columns: [
      { name: "name", aliases: ["name", "fullname"], required: true, validate: required("Name") },
      { name: "phone", aliases: ["phone", "tel"], required: false },
      { name: "email", aliases: ["email"], required: false },
      { name: "jobTitle", aliases: ["jobtitle", "title"], required: false },
      {
        name: "role",
        aliases: ["role"],
        required: true,
        validate: (v) =>
          ["owner", "manager", "worker", "accountant", "viewer"].includes(
            v.trim().toLowerCase()
          )
            ? null
            : `Unknown role "${v}"`,
      },
      { name: "salaryAmount", aliases: ["salary", "salaryamount"], required: false, validate: nonNegativeNumber("Salary") },
      { name: "notes", aliases: ["notes"], required: false },
    ],
    fingerprint: (d) => `employee|${d.name}|${d.phone}|${d.email}`,
  },
  greenhouses: {
    columns: [
      { name: "code", aliases: ["code", "id"], required: true, validate: required("Code") },
      { name: "name", aliases: ["name"], required: true, validate: required("Name") },
      { name: "location", aliases: ["location", "position"], required: false },
      { name: "area", aliases: ["area", "size"], required: false, validate: nonNegativeNumber("Area") },
      { name: "notes", aliases: ["notes"], required: false },
    ],
    fingerprint: (d) => `greenhouse|${d.code}`,
  },
};

/** Detect column mapping from CSV headers (fuzzy, alias-based). */
export function detectMapping(
  entity: ImportEntity,
  headers: string[]
): Record<string, number> {
  const spec = IMPORT_SPECS[entity];
  const normalized = headers.map(normalizeHeader);
  const mapping: Record<string, number> = {};
  for (const col of spec.columns) {
    const idx = normalized.findIndex((h) =>
      col.aliases.some((alias) => h === normalizeHeader(alias))
    );
    if (idx >= 0) mapping[col.name] = idx;
  }
  return mapping;
}

export function parseImport(
  entity: ImportEntity,
  csv: string,
  knownFingerprints: Set<string> = new Set()
): ParsedImport {
  const spec = IMPORT_SPECS[entity];
  const table = parseCsv(csv);
  const headers = table[0] ?? [];
  const mapping = detectMapping(entity, headers);
  const seen = new Set<string>();
  const rows: ParsedImportRow[] = [];

  for (let i = 1; i < table.length; i++) {
    const raw = table[i];
    const data: Record<string, string> = {};
    const errors: string[] = [];

    for (const col of spec.columns) {
      const idx = mapping[col.name];
      const value = idx === undefined ? "" : (raw[idx] ?? "").trim();
      data[col.name] = value;
      if (col.required && !value) {
        errors.push(`${col.name}: missing required value`);
      } else if (value && col.validate) {
        const problem = col.validate(value);
        if (problem) errors.push(`${col.name}: ${problem}`);
      }
    }

    const fingerprint = spec.fingerprint(data);
    const possibleDuplicate = knownFingerprints.has(fingerprint) || seen.has(fingerprint);
    seen.add(fingerprint);

    rows.push({ rowNumber: i + 1, data, errors, possibleDuplicate });
  }

  return {
    entity,
    headers,
    rows,
    summary: {
      totalRows: rows.length,
      validRows: rows.filter((r) => r.errors.length === 0).length,
      invalidRows: rows.filter((r) => r.errors.length > 0).length,
    },
  };
}