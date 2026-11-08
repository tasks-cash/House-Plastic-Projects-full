import type { NextRequest } from "next/server";
import { parseJsonBody, requireModuleRead, requireModuleWrite } from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { audit } from "@/lib/audit";
import { calculateSaleAmounts } from "@/lib/calculations";
import { mapSale } from "@/lib/mappers";
import { formatZodError, saleSchema } from "@/lib/validations";
import Payment from "@/models/Payment";
import Sale from "@/models/Sale";

export const GET = requireModuleRead("sales", async (request: NextRequest) => {
  const { searchParams } = request.nextUrl;
  const search = searchParams.get("search")?.trim();
  const status = searchParams.get("status");
  const greenhouse = searchParams.get("greenhouse");
  const seasonId = searchParams.get("seasonId");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (greenhouse) filter.greenhouse = greenhouse;
  if (seasonId) filter.seasonId = seasonId;
  if (from || to) {
    filter.date = {};
    if (from) (filter.date as Record<string, Date>)["$gte"] = new Date(from);
    if (to) (filter.date as Record<string, Date>)["$lte"] = new Date(to);
  }
  if (search) {
    filter.$or = [
      { client: { $regex: search, $options: "i" } },
      { product: { $regex: search, $options: "i" } },
      { notes: { $regex: search, $options: "i" } },
    ];
  }

  const sales = await Sale.find(filter).sort({ date: -1 }).limit(1000).lean();
  return jsonSuccess(sales.map((s) => mapSale(s)));
});

export const POST = requireModuleWrite("sales", async (request, _context, session) => {
  const body = await parseJsonBody(request);
  const parsed = saleSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  const data = parsed.data;
  const amounts = calculateSaleAmounts({
    weight: data.weight,
    pricePerUnit: data.pricePerUnit,
    discount: data.discount,
    paid: data.paid,
  });

  const sale = await Sale.create({
    date: new Date(data.date),
    client: data.client ?? "",
    greenhouse: data.greenhouse,
    greenhouseId: data.greenhouseId,
    seasonId: data.seasonId,
    cropCycleId: data.cropCycleId,
    product: data.product,
    weight: data.weight,
    unit: data.unit,
    pricePerUnit: data.pricePerUnit,
    discount: amounts.discount,
    total: amounts.total,
    paid: Math.round(Math.max(0, data.paid) * 100) / 100,
    remaining: amounts.remaining,
    status: amounts.status,
    notes: data.notes,
    mediaProof: data.mediaProof.map((m) => ({
      url: m.url,
      type: m.type,
      filename: m.filename,
      uploadedAt: m.uploadedAt ? new Date(m.uploadedAt) : new Date(),
    })),
    createdBy: session.userId,
  });

  // Record the initial payment in the ledger so cash-flow reports stay
  // complete. Historical dates are preserved as given.
  if (sale.paid > 0) {
    await Payment.create({
      kind: "sale",
      targetModel: "Sale",
      target: sale._id,
      amount: sale.paid,
      date: sale.date,
      method: data.paymentMethod,
      notes: "Initial payment at sale entry",
      createdBy: session.userId,
      createdByName: session.name,
    });
  }

  await audit({
    session,
    action: "create",
    entity: "sale",
    entityId: String(sale._id),
    after: { ...mapSale(sale) },
  });

  return jsonSuccess(mapSale(sale), { status: 201 });
});
