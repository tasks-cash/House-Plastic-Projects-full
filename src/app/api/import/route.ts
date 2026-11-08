import { createHash } from "crypto";
import type { NextRequest } from "next/server";
import { parseJsonBody, requireModuleWrite } from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { audit } from "@/lib/audit";
import { parseImport, IMPORT_SPECS, type ImportEntity } from "@/lib/importers";
import { roundMoney } from "@/lib/money";
import ImportBatch from "@/models/ImportBatch";
import Sale from "@/models/Sale";
import Expense from "@/models/Expense";
import Debt from "@/models/Debt";
import Employee from "@/models/Employee";
import Greenhouse from "@/models/Greenhouse";
import Payment from "@/models/Payment";
import { z } from "zod";

const requestSchema = z.object({
  entity: z.enum(["sales", "expenses", "debts", "employees", "greenhouses"]),
  filename: z.string().max(300).optional().default(""),
  csv: z.string().min(1).max(5_000_000),
  mode: z.enum(["preview", "commit"]).default("preview"),
  /** Skip rows flagged as possible duplicates (default true). */
  skipDuplicates: z.boolean().default(true),
});

type RowData = Record<string, string>;

function num(value: string | undefined, fallback = 0): number {
  const n = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(n) ? roundMoney(n) : fallback;
}

/**
 * Fingerprints of already-stored records so repeated imports of the same file
 * cannot silently duplicate transactions.
 */
async function knownFingerprints(entity: ImportEntity): Promise<Set<string>> {
  const spec = IMPORT_SPECS[entity];
  const set = new Set<string>();
  const add = (d: Record<string, string>) => set.add(spec.fingerprint(d));

  if (entity === "sales") {
    for (const s of await Sale.find().select("date client product weight pricePerUnit").lean()) {
      add({
        date: new Date(s.date).toISOString().slice(0, 10),
        client: s.client,
        product: s.product,
        weight: String(s.weight),
        pricePerUnit: String(s.pricePerUnit),
      });
    }
  } else if (entity === "expenses") {
    for (const e of await Expense.find().select("date title amount supplier").lean()) {
      add({
        date: new Date(e.date).toISOString().slice(0, 10),
        title: e.title,
        amount: String(e.amount),
        supplier: e.supplier,
      });
    }
  } else if (entity === "debts") {
    for (const d of await Debt.find().select("date person source amount").lean()) {
      add({
        date: new Date(d.date).toISOString().slice(0, 10),
        person: d.person,
        source: d.source,
        amount: String(d.amount),
      });
    }
  } else if (entity === "employees") {
    for (const e of await Employee.find().select("name phone email").lean()) {
      add({ name: e.name, phone: e.phone ?? "", email: e.email ?? "" });
    }
  } else {
    for (const g of await Greenhouse.find().select("code").lean()) {
      add({ code: g.code });
    }
  }
  return set;
}
async function persistRow(
  entity: ImportEntity,
  data: RowData,
  session: { userId: string; name: string }
): Promise<void> {
  if (entity === "sales") {
    const weight = num(data.weight);
    const pricePerUnit = num(data.pricePerUnit);
    const discount = num(data.discount);
    const total = roundMoney(Math.max(0, weight * pricePerUnit - discount));
    const paid = Math.min(num(data.paid), total);
    const sale = await Sale.create({
      date: new Date(data.date),
      client: data.client,
      greenhouse: data.greenhouse || undefined,
      product: data.product,
      weight,
      unit: data.unit,
      pricePerUnit,
      discount,
      total,
      paid,
      remaining: roundMoney(Math.max(0, total - paid)),
      status: paid >= total ? "paid" : paid > 0 ? "partial" : "unpaid",
      notes: data.notes ?? "",
      mediaProof: [],
      createdBy: session.userId,
    });
    if (paid > 0) {
      await Payment.create({
        kind: "sale",
        targetModel: "Sale",
        target: sale._id,
        amount: paid,
        date: sale.date,
        method: "other",
        notes: "Initial payment (imported)",
        createdByName: session.name,
      });
    }
    return;
  }

  if (entity === "expenses") {
    const amount = num(data.amount);
    const method = (data.payment || "cash") as "cash" | "bank" | "debt" | "other";
    const settled = method !== "debt";
    const paid = settled ? amount : 0;
    const expense = await Expense.create({
      date: new Date(data.date),
      category: data.category,
      title: data.title,
      supplier: data.supplier ?? "",
      amount,
      paid,
      remaining: roundMoney(Math.max(0, amount - paid)),
      payment: method,
      status: paid >= amount ? "paid" : "unpaid",
      greenhouse: data.greenhouse || undefined,
      notes: data.notes ?? "",
      createdBy: session.userId,
    });
    if (paid > 0) {
      await Payment.create({
        kind: "expense",
        targetModel: "Expense",
        target: expense._id,
        amount: paid,
        date: expense.date,
        method,
        notes: "Settled at entry (imported)",
        createdByName: session.name,
      });
    }
    return;
  }

  if (entity === "debts") {
    const amount = num(data.amount);
    const paid = Math.min(num(data.paid), amount);
    const debt = await Debt.create({
      date: new Date(data.date),
      person: data.person,
      category: data.category === "private" ? "private" : "investment",
      direction: (data.direction as "we_owe" | "owed_to_us") ?? "owed_to_us",
      source: data.source,
      amount,
      paid,
      remaining: roundMoney(Math.max(0, amount - paid)),
      dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
      status: paid >= amount ? "paid" : "active",
      notes: data.notes ?? "",
      createdBy: session.userId,
    });
    if (paid > 0) {
      await Payment.create({
        kind: "debt",
        targetModel: "Debt",
        target: debt._id,
        amount: paid,
        date: debt.date,
        method: "other",
        notes: "Initial payment (imported)",
        createdByName: session.name,
      });
    }
    return;
  }

  if (entity === "employees") {
    await Employee.create({
      name: data.name,
      phone: data.phone || undefined,
      email: data.email || undefined,
      jobTitle: data.jobTitle ?? "",
      role: data.role || "worker",
      status: "active",
      salaryAmount: num(data.salaryAmount),
      notes: data.notes ?? "",
    });
    return;
  }

  await Greenhouse.create({
    code: data.code,
    name: data.name,
    location: data.location ?? "",
    area: data.area ? num(data.area) : undefined,
    notes: data.notes ?? "",
    status: "active",
  });
}

/**
 * CSV import — preview or commit.
 *
 * - `mode: "preview"` validates rows and flags duplicates without writing.
 * - `mode: "commit"` persists valid rows; repeated submissions of the same
 *   file are rejected via a file-hash guard, and row-level fingerprints skip
 *   duplicates against existing data (idempotent imports).
 */
export const POST = requireModuleWrite("import", async (request: NextRequest, _context, session) => {
  const body = await parseJsonBody(request);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid import request", { status: 400 });
  }

  const { entity, csv, filename, mode, skipDuplicates } = parsed.data;
  const fileHash = createHash("sha256").update(csv).digest("hex");

  if (mode === "commit") {
    const previous = await ImportBatch.findOne({ entity, fileHash, status: { $ne: "rejected" } });
    if (previous) {
      return jsonError(
        "This exact file has already been imported. Re-uploading it will not create duplicates.",
        { status: 409, details: { batchId: String(previous._id), importedRows: previous.importedRows } }
      );
    }
  }

  const known = await knownFingerprints(entity);
  const parsedRows = parseImport(entity, csv, known);

  if (mode === "preview") {
    return jsonSuccess({
      entity,
      fileHash,
      headers: parsedRows.headers,
      rows: parsedRows.rows.slice(0, 200),
      summary: {
        ...parsedRows.summary,
        duplicateRows: parsedRows.rows.filter((r) => r.possibleDuplicate).length,
      },
    });
  }

  let importedRows = 0;
  let duplicateRows = 0;
  let rejectedRows = 0;
  const errorMessages: string[] = [];

  for (const row of parsedRows.rows) {
    if (row.errors.length > 0) {
      rejectedRows++;
      errorMessages.push(`Row ${row.rowNumber}: ${row.errors.join("; ")}`);
      continue;
    }
    if (row.possibleDuplicate && skipDuplicates) {
      duplicateRows++;
      continue;
    }
    try {
      await persistRow(entity, row.data, { userId: session.userId, name: session.name });
      importedRows++;
    } catch (error) {
      rejectedRows++;
      errorMessages.push(
        `Row ${row.rowNumber}: ${error instanceof Error ? error.message : "save failed"}`
      );
    }
  }

  const batch = await ImportBatch.create({
    entity,
    filename,
    fileHash,
    status: rejectedRows > 0 ? "partial" : "completed",
    totalRows: parsedRows.summary.totalRows,
    importedRows,
    duplicateRows,
    rejectedRows,
    errorMessages: errorMessages.slice(0, 200),
    createdBy: session.userId,
  });

  await audit({
    session,
    action: "import",
    entity,
    summary: `Imported ${importedRows}/${parsedRows.summary.totalRows} rows from ${filename || "CSV"}`,
    after: { batchId: String(batch._id), importedRows, duplicateRows, rejectedRows },
  });

  return jsonSuccess({
    batchId: String(batch._id),
    entity,
    totalRows: parsedRows.summary.totalRows,
    importedRows,
    duplicateRows,
    rejectedRows,
    errorMessages: errorMessages.slice(0, 200),
  });
});